"""Consultas de solo lectura de `planificacion` para `control_avance` (D-19)."""

from __future__ import annotations

from typing import Any

from ..models import PORCENTAJES_AVANCE_DEFECTO, PlanProducto, ReglaAvanceProyecto
from .plan_producto import serializar_plan_producto
from .versiones import obtener_version_proyecto, serializar_version


def obtener_regla_avance_proyecto(proyecto_codigo: str) -> dict[str, Any]:
    regla = ReglaAvanceProyecto.objects.filter(proyecto_codigo=str(proyecto_codigo or "").strip()).first()
    if regla is None:
        return {"porcentajes_estado": dict(PORCENTAJES_AVANCE_DEFECTO)}
    return {
        "porcentajes_estado": dict(regla.porcentajes_estado or PORCENTAJES_AVANCE_DEFECTO),
        "hitos_defecto": list(regla.hitos_defecto or []),
    }


def obtener_linea_base_para_control(
    proyecto_codigo: str,
    *,
    version_id: int | None = None,
) -> dict[str, Any]:
    """Entrega la versión de línea base (vigente por defecto) y mapa `{producto_codigo: plan}`."""
    proy = str(proyecto_codigo or "").strip()
    version = obtener_version_proyecto(proy, version_id=version_id)
    if version is None:
        return {"version": None, "planes_por_codigo": {}}
    planes = PlanProducto.objects.filter(version=version).prefetch_related("hitos")
    mapa = {p.producto_codigo: serializar_plan_producto(p) for p in planes}
    return {
        "version": serializar_version(version, incluir_conteos=False),
        "planes_por_codigo": mapa,
    }
