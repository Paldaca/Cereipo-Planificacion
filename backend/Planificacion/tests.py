"""Pruebas de `planificacion` (12.3 horas/hitos, 12.4 versiones de línea base, Excel, RLS y permisos)."""

from __future__ import annotations

import io
import json
from types import SimpleNamespace

import openpyxl
from cereipo_sso.historial import historial_de
from cereipo_sso.organizacion import con_organizacion
from cereipo_sso.pruebas import payload_de_ejemplo, shell_simulado
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import connection
from django.test import TestCase, override_settings
from fuente_documental.services import crear_o_actualizar_producto_manual

from planificacion.models import VersionLineaBase
from planificacion.services import (
    ErrorPlanificacion,
    actualizar_regla_avance,
    comparar_versiones,
    crear_version_borrador,
    generar_plantilla_excel,
    guardar_plan_producto,
    importar_linea_base_excel,
    listar_plan_proyecto,
    listar_versiones,
    obtener_linea_base_para_control,
    obtener_o_crear_regla,
    publicar_version,
)

MEMORIA = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
COOKIE_SHELL = "cereipo_shell_sesion"

PERMISOS_PLANIFICADOR = [
    "planificacion:inicio:ver",
    "planificacion:dashboard:ver",
    "planificacion:cortes:generar",
    "planificacion:programacion:ver",
    "planificacion:programacion:editar",
    "planificacion:programacion:versionar",
    "planificacion:fuente-documental:ver",
    "planificacion:fuente-documental:gestionar",
]
PERMISOS_GERENTE = [
    "planificacion:inicio:ver",
    "planificacion:dashboard:ver",
    "planificacion:programacion:ver",
    "planificacion:fuente-documental:ver",
]


def _payload_sso(org_id: str, *, permisos: list[str], rol: str = "planificador"):
    return payload_de_ejemplo(
        organizacion={"id": org_id, "codigo": f"org-{org_id}", "nombre": f"Org {org_id}", "zona_horaria": "UTC"},
        aplicacion={
            "codigo": "planificacion",
            "rol": rol,
            "permisos": permisos,
            "roles": {
                "planificador": {"permisos": PERMISOS_PLANIFICADOR, "alcance_disciplina": "todas"},
                "gerente-proyecto": {"permisos": PERMISOS_GERENTE, "alcance_disciplina": "todas"},
            },
        },
        proyectos=[{"codigo": "PRY-01", "nombre": "Planta Sur", "rol": rol, "disciplinas": "*"}],
    )


def _identidad_demo(persona_id: str = "per-1", nombre: str = "Carlos Planificador"):
    return SimpleNamespace(persona_id=persona_id, nombre=nombre)


class PlanificacionServiciosTests(TestCase):
    def setUp(self):
        with con_organizacion("100"):
            crear_o_actualizar_producto_manual(
                "PRY-01",
                {"codigo": "CIV-PL-001", "titulo": "Plano de losa", "disciplina_codigo": "CIV"},
            )
            crear_o_actualizar_producto_manual(
                "PRY-01",
                {"codigo": "ELE-UN-001", "titulo": "Diagrama unifilar", "disciplina_codigo": "ELE"},
            )

    def test_ciclo_linea_base_inmutabilidad_clonacion_y_comparacion(self):
        actor = _identidad_demo()
        with con_organizacion("100"):
            v1 = crear_version_borrador("PRY-01", nombre="Línea base contractual", identidad=actor)
            self.assertEqual(v1["codigo"], "LB-01")
            self.assertEqual(v1["estado"], "borrador")

            # No permite publicar vacía
            with self.assertRaises(ErrorPlanificacion) as ctx_vacia:
                publicar_version("PRY-01", v1["id"], identidad=actor)
            self.assertEqual(ctx_vacia.exception.codigo, "linea_base_vacia")

            # No permite programar un código inexistente
            with self.assertRaises(ErrorPlanificacion) as ctx_inex:
                guardar_plan_producto(
                    "PRY-01",
                    v1["id"],
                    "NO-EXISTE",
                    horas_presupuestadas=20,
                    hitos=[{"codigo_hito": "EMI-FIN", "fecha_planificada": "2027-01-15"}],
                    identidad=actor,
                )
            self.assertEqual(ctx_inex.exception.codigo, "producto_no_encontrado")

            # Programar CIV-PL-001 (deja ELE-UN-001 sin línea base)
            plan_civ = guardar_plan_producto(
                "PRY-01",
                v1["id"],
                "CIV-PL-001",
                horas_presupuestadas=40,
                hitos=[
                    {"codigo_hito": "EMI-INI", "fecha_planificada": "2027-01-10"},
                    {"codigo_hito": "EMI-FIN", "fecha_planificada": "2027-01-20"},
                ],
                observaciones="Incluye memoria estructural",
                identidad=actor,
            )
            self.assertEqual(plan_civ["horas_presupuestadas"], 40.0)
            self.assertEqual(len(plan_civ["hitos"]), 2)

            panorama = listar_plan_proyecto("PRY-01", version_id=v1["id"])
            self.assertEqual(panorama["resumen"]["total_productos"], 2)
            self.assertEqual(panorama["resumen"]["con_linea_base"], 1)
            self.assertEqual(panorama["resumen"]["sin_linea_base"], 1)
            self.assertEqual(panorama["resumen"]["horas_totales"], 40.0)

            # Publicar LB-01
            pub1 = publicar_version("PRY-01", v1["id"], identidad=actor)
            self.assertEqual(pub1["estado"], "vigente")
            self.assertIsNotNone(pub1["publicada_en"])

            # Versión publicada es inmutable
            with self.assertRaises(ErrorPlanificacion) as ctx_inm:
                guardar_plan_producto(
                    "PRY-01",
                    v1["id"],
                    "CIV-PL-001",
                    horas_presupuestadas=60,
                    hitos=[{"codigo_hito": "EMI-FIN", "fecha_planificada": "2027-01-25"}],
                    identidad=actor,
                )
            self.assertEqual(ctx_inm.exception.codigo, "version_inmutable")

            # Clonar LB-01 -> LB-02 exige motivo
            with self.assertRaises(ErrorPlanificacion):
                crear_version_borrador("PRY-01", clonar_de_id=v1["id"], identidad=actor)

            v2 = crear_version_borrador(
                "PRY-01",
                nombre="Ajuste alcance eléctrico",
                motivo_cambio="Cliente agrega diagrama unifilar",
                clonar_de_id=v1["id"],
                identidad=actor,
            )
            self.assertEqual(v2["codigo"], "LB-02")
            self.assertEqual(v2["productos_planificados"], 1)

            guardar_plan_producto(
                "PRY-01",
                v2["id"],
                "ELE-UN-001",
                horas_presupuestadas=25,
                hitos=[{"codigo_hito": "EMI-FIN", "fecha_planificada": "2027-01-30"}],
                identidad=actor,
            )
            pub2 = publicar_version("PRY-01", v2["id"], identidad=actor)
            self.assertEqual(pub2["estado"], "vigente")

            # LB-01 pasó automáticamente a histórica
            versiones = listar_versiones("PRY-01")
            estados = {v["codigo"]: v["estado"] for v in versiones}
            self.assertEqual(estados, {"LB-02": "vigente", "LB-01": "historica"})

            comp = comparar_versiones("PRY-01", v1["id"], v2["id"])
            self.assertEqual(len(comp["diferencias"]), 1)
            self.assertEqual(comp["diferencias"][0]["producto_codigo"], "ELE-UN-001")
            self.assertEqual(comp["diferencias"][0]["delta_horas"], 25.0)

            # Servicio de consulta para control_avance
            ctrl = obtener_linea_base_para_control("PRY-01")
            self.assertEqual(ctrl["version"]["codigo"], "LB-02")
            self.assertIn("CIV-PL-001", ctrl["planes_por_codigo"])
            self.assertIn("ELE-UN-001", ctrl["planes_por_codigo"])

            # Historial visible registrado
            self.assertGreaterEqual(historial_de(proyecto="PRY-01").count(), 4)

    def test_reglas_avance_y_importacion_excel_atomica(self):
        actor = _identidad_demo()
        with con_organizacion("100"):
            regla = obtener_o_crear_regla("PRY-01")
            self.assertEqual(regla.porcentajes_estado["emitido"], 80)

            actualizada = actualizar_regla_avance(
                "PRY-01",
                {"porcentajes_estado": {"emitido": 75, "aprobado": 100}},
                identidad=actor,
                motivo="Ajuste de peso contractual",
            )
            self.assertEqual(actualizada["porcentajes_estado"]["emitido"], 75)

            v1 = crear_version_borrador("PRY-01", identidad=actor)
            plantilla = generar_plantilla_excel("PRY-01", version_id=v1["id"])
            wb = openpyxl.load_workbook(io.BytesIO(plantilla))
            ws = wb.active
            # Modificamos horas y fechas de ambas filas
            ws.cell(row=2, column=4, value=32)
            ws.cell(row=2, column=6, value="2027-01-12")
            ws.cell(row=2, column=7, value="2027-01-22")
            ws.cell(row=3, column=4, value=18)
            ws.cell(row=3, column=6, value="2027-01-15")
            ws.cell(row=3, column=7, value="2027-01-28")
            buf = io.BytesIO()
            wb.save(buf)

            res = importar_linea_base_excel("PRY-01", v1["id"], buf.getvalue(), identidad=actor)
            self.assertEqual(res["actualizados"], 2)

            panorama = listar_plan_proyecto("PRY-01", version_id=v1["id"])
            self.assertEqual(panorama["resumen"]["sin_linea_base"], 0)
            self.assertEqual(panorama["resumen"]["horas_totales"], 50.0)

            # Si una fila tiene producto inexistente, hace rollback completo
            ws.append(["NO-EXISTE-99", "Fake", "CIV", 10, "", "2027-02-01", "2027-02-10"])
            ws.cell(row=2, column=4, value=999)
            buf_err = io.BytesIO()
            wb.save(buf_err)
            with self.assertRaises(ErrorPlanificacion) as ctx_err:
                importar_linea_base_excel("PRY-01", v1["id"], buf_err.getvalue(), identidad=actor)
            self.assertEqual(ctx_err.exception.codigo, "errores_importacion")

            # Confirmar que 999 no quedó guardado (rollback atómico)
            panorama_post = listar_plan_proyecto("PRY-01", version_id=v1["id"])
            self.assertEqual(panorama_post["resumen"]["horas_totales"], 50.0)


@override_settings(CEREIPO_SSO_ACTIVO=True, CACHES=MEMORIA)
class PlanificacionHttpYRlsTests(TestCase):
    def setUp(self):
        cache.clear()
        with con_organizacion("100"):
            crear_o_actualizar_producto_manual(
                "PRY-01",
                {"codigo": "MEC-EQ-001", "titulo": "Hoja de datos bomba", "disciplina_codigo": "MEC"},
            )
        with con_organizacion("200"):
            crear_o_actualizar_producto_manual(
                "PRY-01",
                {"codigo": "AJENO-01", "titulo": "Otro cliente", "disciplina_codigo": "MEC"},
            )
            crear_version_borrador("PRY-01", nombre="LB Org 200")

    def test_flujo_http_planificador_vs_gerente_y_rls(self):
        # Sin identidad -> rechazado (DRF SessionAuthentication devuelve 403)
        self.assertIn(self.client.get("/api/proyectos/PRY-01/programacion/versiones/").status_code, (401, 403))

        # Gerente puede leer, no puede editar ni versionar -> 403
        with shell_simulado(_payload_sso("100", permisos=PERMISOS_GERENTE, rol="gerente-proyecto")):
            self.client.cookies[COOKIE_SHELL] = "sesion-gerente"
            r_ver = self.client.get("/api/proyectos/PRY-01/programacion/productos/")
            self.assertEqual(r_ver.status_code, 200)
            self.assertEqual([p["codigo"] for p in r_ver.json()["productos"]], ["MEC-EQ-001"])

            r_crear = self.client.post(
                "/api/proyectos/PRY-01/programacion/versiones/",
                data=json.dumps({"nombre": "No permitido"}),
                content_type="application/json",
            )
            self.assertEqual(r_crear.status_code, 403)

        # Planificador crea, edita, sube Excel y publica
        with shell_simulado(_payload_sso("100", permisos=PERMISOS_PLANIFICADOR, rol="planificador")):
            self.client.cookies[COOKIE_SHELL] = "sesion-planificador"
            r_v1 = self.client.post(
                "/api/proyectos/PRY-01/programacion/versiones/",
                data=json.dumps({"nombre": "LB Inicial HTTP"}),
                content_type="application/json",
            )
            self.assertEqual(r_v1.status_code, 201)
            v1_id = r_v1.json()["id"]

            r_save = self.client.put(
                f"/api/proyectos/PRY-01/programacion/versiones/{v1_id}/productos/",
                data=json.dumps(
                    {
                        "producto_codigo": "MEC-EQ-001",
                        "horas_presupuestadas": 16,
                        "hitos": [{"codigo_hito": "EMI-FIN", "fecha_planificada": "2027-02-01"}],
                    }
                ),
                content_type="application/json",
            )
            self.assertEqual(r_save.status_code, 200)
            self.assertEqual(r_save.json()["horas_presupuestadas"], 16.0)

            r_tpl = self.client.get(f"/api/proyectos/PRY-01/programacion/versiones/{v1_id}/plantilla-excel/")
            self.assertEqual(r_tpl.status_code, 200)
            wb = openpyxl.load_workbook(io.BytesIO(r_tpl.content))
            wb.active.cell(row=2, column=4, value=24)
            buf = io.BytesIO()
            wb.save(buf)
            archivo = SimpleUploadedFile(
                "lb.xlsx",
                buf.getvalue(),
                content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
            r_up = self.client.post(
                f"/api/proyectos/PRY-01/programacion/versiones/{v1_id}/importar-excel/",
                data={"archivo": archivo},
            )
            self.assertEqual(r_up.status_code, 200)

            r_pub = self.client.post(f"/api/proyectos/PRY-01/programacion/versiones/{v1_id}/publicar/")
            self.assertEqual(r_pub.status_code, 200)
            self.assertEqual(r_pub.json()["estado"], "vigente")

            r_hist = self.client.get("/api/proyectos/PRY-01/programacion/historial/")
            self.assertEqual(r_hist.status_code, 200)
            self.assertGreaterEqual(len(r_hist.json()["resultados"]), 3)

        # RLS en base: dentro de org 100 SQL crudo ve solo 1 versión (LB Inicial HTTP), nunca la de org 200
        with con_organizacion("100"):
            with connection.cursor() as cur:
                cur.execute("SELECT nombre FROM planificacion_version_linea_base")
                nombres = [row[0] for row in cur.fetchall()]
            self.assertEqual(nombres, ["LB Inicial HTTP"])
            self.assertEqual(VersionLineaBase.objects.count(), 1)
