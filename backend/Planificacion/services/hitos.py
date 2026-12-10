"""Normalización y validación de hitos planificados por producto (12.3)."""

from __future__ import annotations

from datetime import date
from decimal import Decimal, InvalidOperation
from typing import Any

from ..models import HitoPlanificado, PlanProducto
from .errores import ErrorPlanificacion
from .reglas_avance import obtener_o_crear_regla


def _parsear_fecha_hito(valor: Any, codigo_hito: str) -> date:
    if isinstance(valor, date):
        return valor
    txt = str(valor or "").strip()[:10]
    if not txt:
        raise ErrorPlanificacion(f"Falta la fecha planificada del hito «{codigo_hito}».")
    try:
        return date.fromisoformat(txt)
    except ValueError as exc:
        raise ErrorPlanificacion(f"Fecha no válida en hito «{codigo_hito}»: debe ser AAAA-MM-DD.") from exc


def _parsear_peso(valor: Any, codigo_hito: str, defecto: Decimal = Decimal("100")) -> Decimal:
    if valor in (None, ""):
        return defecto
    try:
        dec = Decimal(str(valor))
    except (InvalidOperation, ValueError) as exc:
        raise ErrorPlanificacion(f"Peso inválido en hito «{codigo_hito}».") from exc
    if dec < Decimal("0") or dec > Decimal("100"):
        raise ErrorPlanificacion(f"El peso del hito «{codigo_hito}» debe estar entre 0 y 100.")
    return dec.quantize(Decimal("0.01"))


def normalizar_lista_hitos(
    proyecto_codigo: str,
    hitos_raw: Any,
) -> list[dict[str, Any]]:
    """Valida una lista de hitos `{codigo_hito, nombre?, fecha_planificada, peso_pct?, orden?, es_hito_final?}`."""
    if not isinstance(hitos_raw, list):
        raise ErrorPlanificacion("«hitos» debe ser una lista.")
    regla = obtener_o_crear_regla(proyecto_codigo)
    estandares = {h["codigo"]: h for h in (regla.hitos_defecto or [])}

    normalizados: list[dict[str, Any]] = []
    vistos: set[str] = set()
    for idx, item in enumerate(hitos_raw, start=1):
        if not isinstance(item, dict):
            raise ErrorPlanificacion("Cada hito debe ser un objeto JSON.")
        codigo = str(item.get("codigo_hito") or item.get("codigo") or "").strip().upper()[:40]
        if not codigo:
            raise ErrorPlanificacion("Cada hito requiere «codigo_hito».")
        if codigo in vistos:
            raise ErrorPlanificacion(f"Hito duplicado para el mismo producto: «{codigo}».")
        vistos.add(codigo)

        ref = estandares.get(codigo, {})
        nombre = str(item.get("nombre") or ref.get("nombre") or codigo).strip()[:120]
        fecha = _parsear_fecha_hito(item.get("fecha_planificada"), codigo)
        peso_def = Decimal(str(ref.get("peso_pct", 100)))
        peso = _parsear_peso(item.get("peso_pct"), codigo, defecto=peso_def)
        orden = int(item.get("orden") or ref.get("orden") or idx)
        es_final = bool(item.get("es_hito_final", ref.get("es_hito_final", False)))
        normalizados.append(
            {
                "codigo_hito": codigo,
                "nombre": nombre,
                "fecha_planificada": fecha,
                "peso_pct": peso,
                "orden": max(1, orden),
                "es_hito_final": es_final,
            }
        )

    if normalizados and not any(h["es_hito_final"] for h in normalizados):
        normalizados.sort(key=lambda h: (h["orden"], h["fecha_planificada"]))
        normalizados[-1]["es_hito_final"] = True
    normalizados.sort(key=lambda h: (h["orden"], h["fecha_planificada"], h["codigo_hito"]))
    return normalizados


def sincronizar_hitos_plan_producto(
    plan_producto: PlanProducto,
    hitos_normalizados: list[dict[str, Any]],
) -> list[HitoPlanificado]:
    """Reemplaza el conjunto de hitos de un `PlanProducto` en borrador."""
    plan_producto.hitos.all().delete()
    creados: list[HitoPlanificado] = []
    for h in hitos_normalizados:
        creados.append(
            HitoPlanificado.objects.create(
                plan_producto=plan_producto,
                codigo_hito=h["codigo_hito"],
                nombre=h["nombre"],
                fecha_planificada=h["fecha_planificada"],
                peso_pct=h["peso_pct"],
                orden=h["orden"],
                es_hito_final=h["es_hito_final"],
            )
        )
    return creados


def serializar_hito(hito: HitoPlanificado) -> dict[str, Any]:
    return {
        "id": hito.pk,
        "codigo_hito": hito.codigo_hito,
        "nombre": hito.nombre,
        "fecha_planificada": hito.fecha_planificada.isoformat(),
        "peso_pct": float(hito.peso_pct),
        "orden": hito.orden,
        "es_hito_final": hito.es_hito_final,
    }
