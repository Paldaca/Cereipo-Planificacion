"""Vistas DRF de `control_avance` (dashboard ponderado y cortes §9.1)."""

from __future__ import annotations

from datetime import date

from cereipo_sso.drf import TieneIdentidad, permiso
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from .services import construir_dashboard_proyecto

PERMISO_DASHBOARD = "planificacion:dashboard:ver"


@api_view(["GET"])
@permission_classes([TieneIdentidad, permiso(PERMISO_DASHBOARD)])
def dashboard_proyecto(request, proyecto: str):
    fecha_raw = str(request.query_params.get("fecha_corte") or "").strip()
    fecha_corte = None
    if fecha_raw:
        try:
            fecha_corte = date.fromisoformat(fecha_raw[:10])
        except ValueError:
            return Response(
                {"error": "El parámetro `fecha_corte` debe tener formato YYYY-MM-DD."},
                status=status.HTTP_400_BAD_REQUEST,
            )

    version_raw = request.query_params.get("version_id")
    version_id = None
    if version_raw not in (None, ""):
        try:
            version_id = int(version_raw)
        except (TypeError, ValueError):
            return Response(
                {"error": "El parámetro `version_id` debe ser entero."},
                status=status.HTTP_400_BAD_REQUEST,
            )

    return Response(
        construir_dashboard_proyecto(
            proyecto,
            fecha_corte=fecha_corte,
            version_id=version_id,
        )
    )
