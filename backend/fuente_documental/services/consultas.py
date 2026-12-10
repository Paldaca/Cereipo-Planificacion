"""Consultas de solo lectura que consumen `programacion` y `control_avance` (D-19)."""

from __future__ import annotations

from typing import Any

from ..models import EstadoSincronizacion, ProductoProyectado
from .feed_documentos import FUENTE_DOCUMENTOS, feed_documentos_configurado


def serializar_producto(prod: ProductoProyectado) -> dict[str, Any]:
    return {
        "id": prod.pk,
        "proyecto_codigo": prod.proyecto_codigo,
        "producto_externo_id": prod.producto_externo_id,
        "codigo": prod.codigo,
        "titulo": prod.titulo,
        "disciplina_codigo": prod.disciplina_codigo,
        "estado": prod.estado,
        "revision_actual": prod.revision_actual,
        "activo": prod.activo,
        "origen": prod.origen,
        "estado_documental": prod.estado_documental,
        "ultima_emision_fecha": prod.ultima_emision_fecha.isoformat() if prod.ultima_emision_fecha else None,
        "ultimo_transmittal": prod.ultimo_transmittal,
        "ultimo_dictamen_codigo": prod.ultimo_dictamen_codigo,
        "ultimo_dictamen_efecto": prod.ultimo_dictamen_efecto,
        "ultimo_dictamen_fecha": prod.ultimo_dictamen_fecha.isoformat() if prod.ultimo_dictamen_fecha else None,
        "avance_manual_pct": float(prod.avance_manual_pct) if prod.avance_manual_pct is not None else None,
        "actualizado_en": prod.actualizado_en.isoformat(),
    }


def listar_productos_proyecto(
    proyecto_codigo: str,
    *,
    solo_activos: bool = True,
    disciplina: str = "",
) -> list[dict[str, Any]]:
    qs = ProductoProyectado.objects.filter(proyecto_codigo=str(proyecto_codigo or "").strip())
    if solo_activos:
        qs = qs.filter(activo=True)
    if disciplina:
        qs = qs.filter(disciplina_codigo=disciplina.strip().upper())
    return [serializar_producto(p) for p in qs]


def obtener_producto_por_codigo(proyecto_codigo: str, codigo: str) -> dict[str, Any] | None:
    prod = ProductoProyectado.objects.filter(
        proyecto_codigo=str(proyecto_codigo or "").strip(),
        codigo=str(codigo or "").strip(),
    ).first()
    return serializar_producto(prod) if prod else None


def obtener_estado_sincronizacion() -> dict[str, Any]:
    estados = list(EstadoSincronizacion.objects.filter(fuente=FUENTE_DOCUMENTOS))
    fechas = [e.sincronizado_hasta for e in estados if e.sincronizado_hasta is not None]
    return {
        "feed_configurado": feed_documentos_configurado(),
        "sincronizado_hasta": min(fechas).isoformat() if fechas else None,
        "entidades": [
            {
                "entidad": e.entidad,
                "ultimo_cursor": e.ultimo_cursor,
                "cursor_maximo": e.cursor_maximo,
                "atraso_estimado": e.atraso_estimado,
                "sincronizado_hasta": e.sincronizado_hasta.isoformat() if e.sincronizado_hasta else None,
                "ultima_reconciliacion_en": e.ultima_reconciliacion_en.isoformat() if e.ultima_reconciliacion_en else None,
                "ultimo_error": e.ultimo_error,
            }
            for e in estados
        ],
    }


def determinar_modo_operacion_proyecto(proyecto_codigo: str) -> str:
    """Clasifica el proyecto en `documental`, `mixto` o `manual` según el origen de sus productos activos (12.6)."""
    origenes = set(
        ProductoProyectado.objects.filter(
            proyecto_codigo=str(proyecto_codigo or "").strip(),
            activo=True,
        ).values_list("origen", flat=True)
    )
    if origenes == {ProductoProyectado.Origen.FEED}:
        return "documental"
    if origenes == {ProductoProyectado.Origen.MANUAL}:
        return "manual"
    if ProductoProyectado.Origen.FEED in origenes and ProductoProyectado.Origen.MANUAL in origenes:
        return "mixto"
    return "documental" if feed_documentos_configurado() else "manual"
