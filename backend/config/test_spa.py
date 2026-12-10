import tempfile
from pathlib import Path

from django.test import SimpleTestCase, override_settings


# Sin SSO: con el kit encendido cada petición abre una transacción (RLS) y un
# SimpleTestCase no toca la base. Estas pruebas son de la SPA, no del login.
@override_settings(CEREIPO_SSO_ACTIVO=False)
class SpaTests(SimpleTestCase):
    """La SPA se entrega desde Django sin tapar las rutas del backend (D-36)."""

    def setUp(self):
        self._dir = tempfile.TemporaryDirectory()
        self.spa_dir = Path(self._dir.name)
        (self.spa_dir / "index.html").write_text("<!doctype html><title>spa</title>", encoding="utf-8")

    def tearDown(self):
        self._dir.cleanup()

    def test_rutas_de_la_spa_devuelven_el_index(self):
        with override_settings(SPA_DIR=self.spa_dir):
            for ruta in ("/", "/proyectos/P-01/lista-maestra/", "/cualquier/cosa"):
                respuesta = self.client.get(ruta)
                self.assertEqual(respuesta.status_code, 200, ruta)
                self.assertIn(b"<title>spa</title>", respuesta.content)
                self.assertEqual(respuesta["Cache-Control"], "no-cache")

    def test_rutas_del_backend_no_devuelven_la_spa(self):
        with override_settings(SPA_DIR=self.spa_dir):
            for ruta in ("/api/no-existe/", "/static/no-existe.css", "/assets/no-existe.js"):
                self.assertEqual(self.client.get(ruta).status_code, 404, ruta)

    def test_sin_spa_compilada_responde_404(self):
        with override_settings(SPA_DIR=self.spa_dir / "no-existe"):
            self.assertEqual(self.client.get("/").status_code, 404)
