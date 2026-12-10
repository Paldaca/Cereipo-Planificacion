"""Pruebas de `fuente_documental` (12.1 feed + reconciliación + respaldo manual D-24 + D-28)."""

from __future__ import annotations

import json
import uuid
from unittest.mock import patch

from cereipo_sso.cliente import Respuesta
from cereipo_sso.feed import ErrorFeed, huella_instantanea
from cereipo_sso.organizacion import con_organizacion
from django.test import TestCase, override_settings

from fuente_documental.models import DictamenProyectado, EmisionProyectada, EstadoSincronizacion, ProductoProyectado
from fuente_documental.services import (
    ENTIDAD_DICTAMEN,
    ENTIDAD_EMITIDO,
    ENTIDAD_PRODUCTO,
    ErrorFuenteDocumental,
    crear_o_actualizar_producto_manual,
    determinar_modo_operacion_proyecto,
    listar_productos_proyecto,
    reconciliar_documentos,
    registrar_avance_manual,
    sincronizar_documentos,
)

AJUSTES_PLAN = {
    "CEREIPO_SSO_ACTIVO": False,
    "CEREIPO_APP_CODIGO": "planificacion",
    "CEREIPO_APP_SECRETO": "secreto-plan",
}


def _resp_json(datos: dict, estado: int = 200) -> Respuesta:
    return Respuesta(estado=estado, cuerpo=json.dumps(datos).encode("utf-8"), tipo_contenido="application/json")


@override_settings(**AJUSTES_PLAN)
class FuenteDocumentalFeedTests(TestCase):
    def test_consumo_idempotente_y_estado_documental_derivado(self):
        ev_prod_id = str(uuid.uuid4())
        ev_em_id = str(uuid.uuid4())
        ev_dict_id = str(uuid.uuid4())

        respuestas_por_entidad = {
            ENTIDAD_PRODUCTO: {
                "v": 1,
                "entidad": ENTIDAD_PRODUCTO,
                "resultados": [
                    {
                        "cursor": "1",
                        "evento_id": ev_prod_id,
                        "organizacion_id": "100",
                        "entidad": ENTIDAD_PRODUCTO,
                        "accion": "creado",
                        "clave": "PRY-01:10",
                        "contrato_version": 1,
                        "payload": {
                            "producto_id": "10",
                            "proyecto_codigo": "PRY-01",
                            "codigo": "PAL-01-CIV-PL-001",
                            "titulo": "Plano de fundaciones",
                            "disciplina_codigo": "CIV",
                            "estado": "activo",
                            "revision_actual": "A",
                            "activo": True,
                        },
                    }
                ],
                "cursor": "1",
                "cursor_maximo": "1",
                "hay_mas": False,
            },
            ENTIDAD_EMITIDO: {
                "v": 1,
                "entidad": ENTIDAD_EMITIDO,
                "resultados": [
                    {
                        "cursor": "1",
                        "evento_id": ev_em_id,
                        "organizacion_id": "100",
                        "entidad": ENTIDAD_EMITIDO,
                        "accion": "hecho",
                        "clave": "5:1",
                        "contrato_version": 1,
                        "payload": {
                            "emision_id": "5:1",
                            "producto_id": "10",
                            "producto_codigo": "PAL-01-CIV-PL-001",
                            "proyecto_codigo": "PRY-01",
                            "disciplina_codigo": "CIV",
                            "transmittal_codigo": "TR-001",
                            "revision": "A",
                            "proposito": "IFA",
                            "fecha_efectiva": "2026-12-09",
                        },
                    }
                ],
                "cursor": "1",
                "cursor_maximo": "1",
                "hay_mas": False,
            },
            ENTIDAD_DICTAMEN: {
                "v": 1,
                "entidad": ENTIDAD_DICTAMEN,
                "resultados": [
                    {
                        "cursor": "1",
                        "evento_id": ev_dict_id,
                        "organizacion_id": "100",
                        "entidad": ENTIDAD_DICTAMEN,
                        "accion": "creado",
                        "clave": "9",
                        "contrato_version": 1,
                        "payload": {
                            "dictamen_id": "9",
                            "producto_id": "10",
                            "producto_codigo": "PAL-01-CIV-PL-001",
                            "proyecto_codigo": "PRY-01",
                            "revision": "A",
                            "dictamen_codigo": "APR",
                            "efecto": "cierra_ciclo",
                            "fecha_dictamen": "2026-12-10",
                            "es_vigente": True,
                        },
                    }
                ],
                "cursor": "1",
                "cursor_maximo": "1",
                "hay_mas": False,
            },
        }

        def fake_http(_metodo, url, _cabeceras):
            for ent, datos in respuestas_por_entidad.items():
                if f"entidad={ent}" in url:
                    return _resp_json(datos)
            return _resp_json({}, estado=404)

        with patch("cereipo_sso.cliente.request_http", side_effect=fake_http):
            r1 = sincronizar_documentos("100", fuente_url="http://doc.local", servicio_secreto="sec-123")
            # Re-ejecución idempotente: no duplica ni falla
            r2 = sincronizar_documentos("100", fuente_url="http://doc.local", servicio_secreto="sec-123")

        self.assertEqual(r1["entidades"][ENTIDAD_PRODUCTO]["procesados"], 1)
        self.assertEqual(r2["entidades"][ENTIDAD_PRODUCTO]["procesados"], 0)

        with con_organizacion("100"):
            prods = listar_productos_proyecto("PRY-01")
            self.assertEqual(len(prods), 1)
            self.assertEqual(prods[0]["estado_documental"], "aprobado")
            self.assertEqual(prods[0]["ultimo_transmittal"], "TR-001")
            self.assertEqual(prods[0]["ultimo_dictamen_efecto"], "cierra_ciclo")
            self.assertEqual(EmisionProyectada.objects.count(), 1)
            self.assertEqual(DictamenProyectado.objects.count(), 1)
            self.assertEqual(EstadoSincronizacion.objects.count(), 3)
            self.assertEqual(determinar_modo_operacion_proyecto("PRY-01"), "documental")

            # D-28: no se puede editar manualmente un producto proveniente del feed
            with self.assertRaises(ErrorFuenteDocumental) as ctx:
                crear_o_actualizar_producto_manual(
                    "PRY-01",
                    {"codigo": "PAL-01-CIV-PL-001", "titulo": "Intento piso"},
                )
            self.assertEqual(ctx.exception.codigo, "solo_lectura_d28")

    def test_rechaza_evento_de_otra_organizacion(self):
        lote_ajeno = {
            "v": 1,
            "entidad": ENTIDAD_PRODUCTO,
            "resultados": [
                {
                    "cursor": "1",
                    "evento_id": str(uuid.uuid4()),
                    "organizacion_id": "200",
                    "entidad": ENTIDAD_PRODUCTO,
                    "accion": "creado",
                    "clave": "PRY-01:99",
                    "contrato_version": 1,
                    "payload": {
                        "producto_id": "99",
                        "proyecto_codigo": "PRY-01",
                        "codigo": "AJENO-001",
                        "titulo": "No debe entrar",
                        "disciplina_codigo": "CIV",
                        "estado": "activo",
                        "activo": True,
                    },
                }
            ],
            "cursor": "1",
            "cursor_maximo": "1",
            "hay_mas": False,
        }
        with patch("cereipo_sso.cliente.request_http", return_value=_resp_json(lote_ajeno)):
            with self.assertRaises(ErrorFeed):
                sincronizar_documentos(
                    "100",
                    entidades=(ENTIDAD_PRODUCTO,),
                    fuente_url="http://doc.local",
                    servicio_secreto="sec-123",
                )
        with con_organizacion("100"):
            self.assertEqual(ProductoProyectado.objects.count(), 0)

    def test_reconciliacion_corrige_diferencias_por_huella(self):
        registros = [
            {
                "clave": "PRY-02:50",
                "activo": True,
                "datos": {
                    "producto_id": "50",
                    "proyecto_codigo": "PRY-02",
                    "codigo": "PAL-02-ELE-UN-001",
                    "titulo": "Diagrama unifilar",
                    "disciplina_codigo": "ELE",
                    "estado": "activo",
                    "revision_actual": "0",
                    "activo": True,
                },
            }
        ]
        respuesta_snap = {
            "v": 1,
            "entidad": ENTIDAD_PRODUCTO,
            "organizacion_id": "100",
            "conteo": 1,
            "huella_sha256": huella_instantanea(registros),
            "pagina": 1,
            "hay_mas": False,
            "resultados": registros,
        }
        with patch("cereipo_sso.cliente.request_http", return_value=_resp_json(respuesta_snap)):
            res = reconciliar_documentos(
                "100",
                entidades=(ENTIDAD_PRODUCTO,),
                fuente_url="http://doc.local",
                servicio_secreto="sec-123",
            )
        self.assertTrue(res["entidades"][ENTIDAD_PRODUCTO]["coincide"])
        self.assertEqual(res["entidades"][ENTIDAD_PRODUCTO]["corregidos"], 1)

    def test_respaldo_manual_d24_funciona_sin_feed(self):
        with con_organizacion("100"):
            prod = crear_o_actualizar_producto_manual(
                "PRY-MAN",
                {"codigo": "MAN-001", "titulo": "Memoria de cálculo", "disciplina_codigo": "CIV"},
            )
            self.assertEqual(prod.origen, ProductoProyectado.Origen.MANUAL)
            self.assertEqual(determinar_modo_operacion_proyecto("PRY-MAN"), "manual")

            prod = registrar_avance_manual("PRY-MAN", "MAN-001", "65.5")
            self.assertEqual(float(prod.avance_manual_pct), 65.5)
