"""Pruebas de `control_avance`: dashboard ponderado por horas y atrasos (12.5)."""

from __future__ import annotations

from datetime import date

from cereipo_sso.organizacion import con_organizacion
from cereipo_sso.pruebas import payload_de_ejemplo, shell_simulado
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from fuente_documental.services import crear_o_actualizar_producto_manual
from planificacion.services import (
    crear_version_borrador,
    guardar_plan_producto,
    publicar_version,
)

from .services import construir_dashboard_proyecto

AJUSTES_PLAN = {
    "CEREIPO_SSO_ACTIVO": False,
    "CEREIPO_APP_CODIGO": "planificacion",
    "CEREIPO_APP_SECRETO": "secreto-plan",
    "CACHES": {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}},
}


def _payload_sso(org_id: str = "100"):
    return payload_de_ejemplo(
        organizacion={"id": org_id, "codigo": f"org-{org_id}", "nombre": f"Org {org_id}", "zona_horaria": "UTC"},
        aplicacion={
            "codigo": "planificacion",
            "rol": "planificador",
            "permisos": ["planificacion:dashboard:ver"],
            "roles": {
                "planificador": {"permisos": ["planificacion:dashboard:ver"], "alcance_disciplina": "todas"},
            },
        },
        proyectos=[{"codigo": "PRY-01", "nombre": "Planta Sur", "rol": "planificador", "disciplinas": "*"}],
    )


@override_settings(**AJUSTES_PLAN)
class ControlAvanceDashboardTests(TestCase):
    def test_construir_dashboard_cruza_productos_y_linea_base(self):
        with con_organizacion("org-demo"):
            crear_o_actualizar_producto_manual(
                "PROY-01",
                {
                    "codigo": "PAL-001",
                    "titulo": "Plano de implantación",
                    "disciplina_codigo": "CIV",
                    "revision_actual": "A",
                    "estado_documental": "emitido",
                    "avance_manual_pct": 50,
                },
            )
            crear_o_actualizar_producto_manual(
                "PROY-01",
                {
                    "codigo": "PAL-002",
                    "titulo": "Memoria de cálculo",
                    "disciplina_codigo": "EST",
                    "revision_actual": "0",
                    "estado_documental": "sin_iniciar",
                },
            )

            v = crear_version_borrador("PROY-01", nombre="LB-01")
            guardar_plan_producto(
                "PROY-01",
                v["id"],
                "PAL-001",
                horas_presupuestadas=100,
                hitos=[
                    {
                        "codigo_hito": "REV-A",
                        "etiqueta": "Emisión Rev A",
                        "porcentaje_objetivo": 50,
                        "fecha_planificada": "2026-12-01",
                    },
                    {
                        "codigo_hito": "REV-0",
                        "etiqueta": "Emisión IFC",
                        "porcentaje_objetivo": 100,
                        "fecha_planificada": "2026-12-20",
                    },
                ],
            )
            publicar_version("PROY-01", v["id"])

            dash = construir_dashboard_proyecto("PROY-01", fecha_corte=date(2026, 12, 15))

        self.assertEqual(dash["proyecto_codigo"], "PROY-01")
        self.assertEqual(dash["resumen"]["total_productos"], 2)
        self.assertEqual(dash["resumen"]["sin_linea_base"], 1)
        self.assertEqual(dash["resumen"]["horas_totales"], 100.0)
        self.assertGreater(dash["resumen"]["avance_real_ponderado"], 0.0)

        por_codigo = {p["codigo"]: p for p in dash["productos"]}
        self.assertEqual(por_codigo["PAL-001"]["porcentaje_real"], 50.0)
        self.assertIn(por_codigo["PAL-001"]["nivel"], ("al_dia", "por_vencer"))
        self.assertEqual(por_codigo["PAL-002"]["nivel"], "sin_linea_base")

        por_disc = {d["disciplina"]: d for d in dash["resumen"]["por_disciplina"]}
        self.assertEqual(por_disc["CIV"]["tareas_totales"], 1)
        self.assertEqual(por_disc["CIV"]["tareas_realizadas"], 0)
        self.assertEqual(por_disc["CIV"]["avance_real"], 0.0)

    def test_endpoint_dashboard_responde_json(self):
        client = APIClient()
        with override_settings(CEREIPO_SSO_ACTIVO=True), shell_simulado(_payload_sso("100")):
            client.cookies["cereipo_shell_sesion"] = "sesion-demo"
            resp = client.get("/api/proyectos/PRY-01/control-avance/dashboard/?fecha_corte=2026-12-15")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["proyecto_codigo"], "PRY-01")
        self.assertIn("productos", data)
        self.assertIn("resumen", data)

    def test_endpoint_dashboard_valida_fecha_invalida(self):
        client = APIClient()
        with override_settings(CEREIPO_SSO_ACTIVO=True), shell_simulado(_payload_sso("100")):
            client.cookies["cereipo_shell_sesion"] = "sesion-demo"
            resp = client.get("/api/proyectos/PRY-01/control-avance/dashboard/?fecha_corte=no-es-fecha")
        self.assertEqual(resp.status_code, 400)
