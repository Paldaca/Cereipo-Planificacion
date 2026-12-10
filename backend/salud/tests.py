from unittest import mock

from django.test import SimpleTestCase, TestCase


class SaludRespuestaTests(SimpleTestCase):
    """Forma de la respuesta, sin tocar la base ni Redis."""

    def _pedir(self, base="ok", redis="ok"):
        with (
            mock.patch("salud.views.revisar_base", return_value=base),
            mock.patch("salud.views.revisar_redis", return_value=redis),
        ):
            return self.client.get("/salud/")

    def test_todo_sano_responde_200_con_el_contrato(self):
        respuesta = self._pedir()
        self.assertEqual(respuesta.status_code, 200)
        datos = respuesta.json()
        self.assertEqual(datos["estado"], "ok")
        self.assertEqual(datos["contrato"], 1)
        self.assertIn("version", datos)
        self.assertEqual(datos["componentes"], {"base": "ok", "redis": "ok"})

    def test_sin_base_responde_503(self):
        respuesta = self._pedir(base="error")
        self.assertEqual(respuesta.status_code, 503)
        self.assertEqual(respuesta.json()["estado"], "error")

    def test_sin_redis_responde_503(self):
        respuesta = self._pedir(redis="error")
        self.assertEqual(respuesta.status_code, 503)
        self.assertEqual(respuesta.json()["componentes"]["redis"], "error")

    def test_solo_acepta_get(self):
        self.assertEqual(self.client.post("/salud/").status_code, 405)


class SaludIntegracionTests(TestCase):
    """Contra PostgreSQL y Redis reales (iniciar.ps1 del Shell o servicios del CI)."""

    def test_base_y_redis_reales_responden(self):
        respuesta = self.client.get("/salud/")
        self.assertEqual(respuesta.status_code, 200, respuesta.json())
