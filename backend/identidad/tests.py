"""Login único con el kit, sin levantar el Shell (`cereipo_sso.pruebas`).

Toda app nacida de la plantilla hereda estas pruebas: si fallan, el SSO de
la app está mal conectado.
"""

from django.core.cache import cache
from django.test import TestCase, override_settings

from cereipo_sso.models import CuentaEspejo
from cereipo_sso.pruebas import payload_de_ejemplo, shell_simulado

COOKIE_SHELL = "cereipo_shell_sesion"
CON_PROYECTO = payload_de_ejemplo(proyectos=[{"codigo": "P-014", "nombre": "Planta Norte", "rol": "elaborador", "disciplinas": ["CIV"]}])


@override_settings(
    CEREIPO_SSO_ACTIVO=True,
    CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}},
)
class YoTests(TestCase):
    def setUp(self):
        cache.clear()

    def test_sin_cookie_del_shell_es_401(self):
        r = self.client.get("/api/yo/")
        self.assertEqual((r.status_code, r.json()["error"]), (401, "sin-sesion"))

    def test_con_sesion_del_shell_responde_la_persona(self):
        with shell_simulado(CON_PROYECTO):
            self.client.cookies[COOKIE_SHELL] = "sesion"
            r = self.client.get("/api/yo/")
        self.assertEqual(r.status_code, 200)
        datos = r.json()
        self.assertEqual(datos["persona"]["id"], "10")
        self.assertEqual(datos["proyectos"][0]["codigo"], "P-014")
        self.assertTrue(CuentaEspejo.objects.filter(shell_id="1").exists())

    def test_el_shell_cierra_la_sesion(self):
        with shell_simulado(None):
            self.client.cookies[COOKIE_SHELL] = "vencida"
            r = self.client.get("/api/yo/")
        self.assertEqual((r.status_code, r.json()["error"]), (401, "sesion-vencida"))

    def test_shell_caido_sin_sesion_previa_es_503(self):
        with shell_simulado(caido=True):
            self.client.cookies[COOKIE_SHELL] = "sesion"
            self.assertEqual(self.client.get("/api/yo/").status_code, 503)

    def test_salud_no_depende_del_shell(self):
        with shell_simulado(caido=True) as simulado:
            self.client.cookies[COOKIE_SHELL] = "sesion"
            self.client.get("/salud/")
            simulado.assert_not_called()


@override_settings(CEREIPO_SSO_ACTIVO=False)
class ApagadoTests(TestCase):
    def test_con_el_sso_apagado_no_hay_identidad(self):
        self.client.cookies[COOKIE_SHELL] = "sesion"
        self.assertEqual(self.client.get("/api/yo/").status_code, 401)
