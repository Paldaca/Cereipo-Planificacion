"""`GET /api/yo/`: quién es el usuario según el Shell (ejemplo del kit).

Sirve para probar el login único de punta a punta y como modelo de cómo una
vista usa `request.cereipo`. Una app nueva la conserva o la reemplaza por la
suya; no lleva lógica de negocio.
"""

from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET

from cereipo_sso.decoradores import requiere_identidad


@never_cache
@require_GET
@requiere_identidad
def yo(request):
    i = request.cereipo
    return JsonResponse(
        {
            "persona": {"id": i.persona_id, "nombre": i.nombre, "correo": i.correo},
            "organizacion": {"codigo": i.organizacion["codigo"], "nombre": i.organizacion["nombre"]},
            "rol": i.rol(),
            "proyectos": [{"codigo": p["codigo"], "nombre": p.get("nombre", ""), "rol": p["rol"]} for p in i.proyectos],
            "gracia": i.gracia,
        }
    )
