"""Manifiesto (contratos §4) e id de petición en los logs (2.9)."""

import io
import logging
import re
from pathlib import Path

from django.test import SimpleTestCase, override_settings

from . import manifiesto as m
from .peticion import CABECERA, FiltroIdPeticion, id_actual

MANIFIESTO = "/.well-known/cereipo-app.json"
CONFIGURACION_PANEL = Path(__file__).resolve().parents[2] / "frontend" / "src" / "administracion" / "configuracion.ts"


# Sin SSO: estas pruebas no tocan la base (ver test_spa.py).
@override_settings(CEREIPO_SSO_ACTIVO=False)
class ManifiestoTests(SimpleTestCase):
    def test_se_publica(self):
        r = self.client.get("/.well-known/cereipo-app.json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r["Content-Type"], "application/json")
        datos = r.json()
        self.assertEqual(datos["codigo"], m.CODIGO)
        self.assertEqual(datos["contrato"], 1)

    def test_panel_obligatorio_d42(self):
        # Las mismas reglas que valida el Shell al registrar (catalogo/manifiestos.py).
        datos = m.manifiesto()
        slugs = {p["slug"] for p in datos["permisos"]}
        self.assertIn(m.GESTIONAR, slugs)
        panel = [e for e in datos["menu"] if e["id"] == "administracion"]
        self.assertEqual(len(panel), 1)
        self.assertEqual((panel[0]["permiso"], panel[0]["ruta"]), (m.GESTIONAR, m.RUTA_PANEL))
        self.assertTrue(any(m.GESTIONAR in r["permisos"] for r in datos["roles_sugeridos"]))

    def test_permisos_y_menu_coherentes(self):
        datos = m.manifiesto()
        slugs = {p["slug"] for p in datos["permisos"]}
        for p in slugs:
            self.assertRegex(p, rf"^{m.CODIGO}:[a-z0-9-]+:[a-z0-9-]+$")
        for e in datos["menu"]:
            self.assertIn(e["permiso"], slugs)
            self.assertTrue(e["ruta"].startswith("/"))
        for r in datos["roles_sugeridos"]:
            self.assertNotEqual(r["slug"], "sin-acceso")
            self.assertLessEqual(set(r["permisos"]), slugs)

    def test_coincide_con_el_panel_del_frontend(self):
        ts = CONFIGURACION_PANEL.read_text(encoding="utf-8")
        self.assertIn(f"codigo: '{m.CODIGO}'", ts)
        self.assertIn(f"requiereProyecto: {'true' if m.REQUIERE_PROYECTO else 'false'}", ts)
        recurso = re.search(r"recurso: '([a-z0-9-]+)'", ts)
        self.assertEqual(recurso.group(1) if recurso else None, m.RECURSO_AMBITO)


@override_settings(CEREIPO_SSO_ACTIVO=False)
class IdPeticionTests(SimpleTestCase):
    def test_genera_y_devuelve_el_id(self):
        r = self.client.get(MANIFIESTO)
        self.assertRegex(r[CABECERA], r"^[0-9a-f]{32}$")
        self.assertNotEqual(r[CABECERA], self.client.get(MANIFIESTO)[CABECERA])

    def test_respeta_un_id_sano_y_descarta_uno_raro(self):
        self.assertEqual(self.client.get(MANIFIESTO, HTTP_X_REQUEST_ID="traefik-1234abcd")[CABECERA], "traefik-1234abcd")
        for raro in ("corto", "a b c d e f g h", "x" * 65, "id\nfalso-en-el-log"):
            self.assertRegex(self.client.get(MANIFIESTO, HTTP_X_REQUEST_ID=raro)[CABECERA], r"^[0-9a-f]{32}$")

    def test_cada_linea_de_log_lleva_el_id(self):
        salida = io.StringIO()
        manejador = logging.StreamHandler(salida)
        manejador.addFilter(FiltroIdPeticion())
        manejador.setFormatter(logging.Formatter("[{peticion}] {message}", style="{"))
        registro = logging.getLogger("django.request")
        registro.addHandler(manejador)
        try:
            # Un 404 lo escribe django.request después de la cadena de middleware.
            self.client.get("/api/no-existe/", HTTP_X_REQUEST_ID="prueba-12345678")
        finally:
            registro.removeHandler(manejador)
        self.assertIn("[prueba-12345678] Not Found: /api/no-existe/", salida.getvalue())
        self.assertEqual(id_actual(), "-")
