"""`GET /api/administracion/ambitos/?proyecto=<codigo>`: los ámbitos propios
de la organización activa (solo lectura; el resto de la API del panel es de
la 2.3c). La consulta no filtra a mano por organización: lo hacen el kit y
la base (D-27). El proyecto debe ser uno de la identidad.
"""

from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET

from cereipo_sso.decoradores import requiere_identidad

from .models import AmbitoPropio


@never_cache
@require_GET
@requiere_identidad
def ambitos(request):
    proyecto = request.GET.get("proyecto", "")
    identidad = request.cereipo
    if proyecto and identidad.rol(proyecto=proyecto) is None:
        return JsonResponse({"error": "sin-acceso", "mensaje": "No tienes acceso a ese proyecto."}, status=403)
    consulta = AmbitoPropio.objects.all()
    if proyecto:
        consulta = consulta.filter(proyecto=proyecto)
    return JsonResponse(
        {"ambitos": [{"proyecto": a.proyecto, "codigo": a.codigo, "nombre": a.nombre, "activo": a.activo} for a in consulta]}
    )
