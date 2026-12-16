from django.contrib import admin
from django.urls import include, path, re_path

from administracion.views import ambitos
from identidad.views import yo
from salud.views import salud

from . import manifiesto
from .spa import RUTAS_DEL_BACKEND, spa

_EXCLUIDAS = "|".join(r.replace(".", r"\.") for r in RUTAS_DEL_BACKEND)

urlpatterns = [
    path("salud/", salud, name="salud"),
    path(".well-known/cereipo-app.json", manifiesto.vista, name="manifiesto"),
    path("api/yo/", yo, name="yo"),
    path("api/administracion/ambitos/", ambitos, name="ambitos"),
    path("api/", include("fuente_documental.urls")),
    path("api/", include("planificacion.urls")),
    path("api/", include("control_avance.urls")),
    path("admin/", admin.site.urls),
    # Siempre el último: cualquier otra ruta es de la SPA (D-36).
    re_path(rf"^(?!{_EXCLUIDAS}).*$", spa, name="spa"),
]
