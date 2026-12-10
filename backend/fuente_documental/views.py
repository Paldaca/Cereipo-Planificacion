"""Vistas DRF de `fuente_documental` (12.1 y respaldo manual D-24)."""

from __future__ import annotations

from cereipo_sso.drf import TieneIdentidad, permiso
from cereipo_sso.feed import ErrorFeed
from cereipo_sso.organizacion import organizacion_actual
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from .services import (
    ErrorFuenteDocumental,
    crear_o_actualizar_producto_manual,
    determinar_modo_operacion_proyecto,
    listar_productos_proyecto,
    obtener_estado_sincronizacion,
    reconciliar_documentos,
    registrar_avance_manual,
    serializar_producto,
    sincronizar_documentos,
)

PERMISO_VER = "planificacion:fuente-documental:ver"
PERMISO_GESTIONAR = "planificacion:fuente-documental:gestionar"


@api_view(["GET"])
@permission_classes([TieneIdentidad, permiso(PERMISO_VER)])
def estado_sincronizacion(request):
    _ = request
    return Response(obtener_estado_sincronizacion())


@api_view(["POST"])
@permission_classes([TieneIdentidad, permiso(PERMISO_GESTIONAR)])
def sincronizar_ahora(request):
    org_id = organizacion_actual() or (request.cereipo.organizacion_id if getattr(request, "cereipo", None) else "")
    if not org_id:
        return Response({"error": "No hay organización activa."}, status=status.HTTP_400_BAD_REQUEST)
    try:
        resultado = sincronizar_documentos(org_id)
    except ErrorFeed as exc:
        return Response(
            {"error": str(exc), "codigo": "feed_no_disponible"},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    return Response(resultado)


@api_view(["POST"])
@permission_classes([TieneIdentidad, permiso(PERMISO_GESTIONAR)])
def reconciliar_ahora(request):
    org_id = organizacion_actual() or (request.cereipo.organizacion_id if getattr(request, "cereipo", None) else "")
    if not org_id:
        return Response({"error": "No hay organización activa."}, status=status.HTTP_400_BAD_REQUEST)
    try:
        resultado = reconciliar_documentos(org_id)
    except ErrorFeed as exc:
        return Response(
            {"error": str(exc), "codigo": "feed_no_disponible"},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    return Response(resultado)


@api_view(["GET", "POST"])
@permission_classes([TieneIdentidad, permiso(PERMISO_VER)])
def productos_proyecto(request, proyecto: str):
    if request.method == "GET":
        solo_activos = str(request.query_params.get("solo_activos", "true")).lower() != "false"
        disciplina = str(request.query_params.get("disciplina", "") or "")
        return Response(
            {
                "proyecto_codigo": proyecto,
                "modo_operacion": determinar_modo_operacion_proyecto(proyecto),
                "productos": listar_productos_proyecto(
                    proyecto,
                    solo_activos=solo_activos,
                    disciplina=disciplina,
                ),
            }
        )

    identidad = getattr(request, "cereipo", None)
    if identidad is not None and not identidad.puede(PERMISO_GESTIONAR):
        return Response({"error": "sin-permiso"}, status=status.HTTP_403_FORBIDDEN)

    try:
        prod = crear_o_actualizar_producto_manual(proyecto, request.data or {})
    except ErrorFuenteDocumental as exc:
        return Response({"error": exc.mensaje, "codigo": exc.codigo}, status=exc.status)
    return Response(serializar_producto(prod), status=status.HTTP_201_CREATED)


@api_view(["PATCH"])
@permission_classes([TieneIdentidad, permiso(PERMISO_GESTIONAR)])
def avance_manual_producto(request, proyecto: str, codigo: str):
    try:
        prod = registrar_avance_manual(proyecto, codigo, (request.data or {}).get("avance_manual_pct"))
    except ErrorFuenteDocumental as exc:
        return Response({"error": exc.mensaje, "codigo": exc.codigo}, status=exc.status)
    return Response(serializar_producto(prod))
