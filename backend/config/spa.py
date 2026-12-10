"""
Entrega la SPA compilada (D-36): toda ruta que no sea del backend devuelve
``index.html`` y React Router resuelve la pantalla. Así un enlace profundo o
un F5 funcionan dentro y fuera del Shell.

Los archivos de ``/assets/`` los sirve WhiteNoise (``WHITENOISE_ROOT``).
"""

from __future__ import annotations

from django.conf import settings
from django.http import Http404, HttpResponse
from django.views.decorators.http import require_GET

# Rutas del backend: nunca devuelven la SPA (un 404 debe ser un 404).
RUTAS_DEL_BACKEND = ("api/", "admin/", "salud/", "static/", "assets/", ".well-known/")


@require_GET
def spa(request, ruta: str = ""):
    indice = settings.SPA_DIR / "index.html"
    if not indice.is_file():
        raise Http404("La SPA no está compilada (npm run build en frontend/).")
    respuesta = HttpResponse(indice.read_bytes(), content_type="text/html; charset=utf-8")
    # El index.html cambia en cada despliegue: no se guarda en caché. Los
    # archivos de /assets/ llevan hash en el nombre y sí se cachean.
    respuesta["Cache-Control"] = "no-cache"
    return respuesta
