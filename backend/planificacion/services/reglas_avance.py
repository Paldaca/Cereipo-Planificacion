"""Gestión de reglas configurables de avance y hitos estándar por proyecto (1.5 / 12.3)."""

from __future__ import annotations

from typing import Any

from cereipo_sso.historial import calcular_cambios, registrar_cambio
from django.db import transaction

from ..models import HITOS_DEFECTO, PORCENTAJES_AVANCE_DEFECTO, ReglaAvanceProyecto
from .errores import ErrorPlanificacion

ESTADOS_DOCUMENTALES_REGLA = tuple(PORCENTAJES_AVANCE_DEFECTO.keys())


def _normalizar_porcentajes(raw: Any) -> dict[str, int]:
    if not isinstance(raw, dict):
        raise ErrorPlanificacion("«porcentajes_estado» debe ser un objeto JSON.")
    salida: dict[str, int] = {}
    for estado, defecto in PORCENTAJES_AVANCE_DEFECTO.items():
        val = raw.get(estado, defecto)
        if isinstance(val, bool) or not isinstance(val, (int, float)):
            raise ErrorPlanificacion(f"El porcentaje para «{estado}» debe ser numérico (0..100).")
        entero = int(round(float(val)))
        if entero < 0 or entero > 100:
            raise ErrorPlanificacion(f"El porcentaje para «{estado}» debe estar entre 0 y 100.")
        salida[estado] = entero
    return salida


def _normalizar_hitos_defecto(raw: Any) -> list[dict[str, Any]]:
    if not isinstance(raw, list) or not raw:
        raise ErrorPlanificacion("«hitos_defecto» debe tener al menos un hito.")
    salida: list[dict[str, Any]] = []
    vistos: set[str] = set()
    for idx, item in enumerate(raw, start=1):
        if not isinstance(item, dict):
            raise ErrorPlanificacion("Cada hito estándar debe ser un objeto JSON.")
        codigo = str(item.get("codigo") or "").strip().upper()[:40]
        nombre = str(item.get("nombre") or "").strip()[:120]
        if not codigo or not nombre:
            raise ErrorPlanificacion("Cada hito estándar requiere «codigo» y «nombre».")
        if codigo in vistos:
            raise ErrorPlanificacion(f"Código de hito estándar duplicado: «{codigo}».")
        vistos.add(codigo)
        peso = item.get("peso_pct", 100)
        if isinstance(peso, bool) or not isinstance(peso, (int, float)) or peso < 0 or peso > 100:
            raise ErrorPlanificacion(f"«peso_pct» del hito «{codigo}» debe estar entre 0 y 100.")
        orden = int(item.get("orden") or idx)
        salida.append(
            {
                "codigo": codigo,
                "nombre": nombre,
                "orden": max(1, orden),
                "peso_pct": round(float(peso), 2),
                "es_hito_final": bool(item.get("es_hito_final", False)),
            }
        )
    if not any(h["es_hito_final"] for h in salida):
        salida[-1]["es_hito_final"] = True
    salida.sort(key=lambda h: (h["orden"], h["codigo"]))
    return salida


def serializar_regla(regla: ReglaAvanceProyecto) -> dict[str, Any]:
    return {
        "proyecto_codigo": regla.proyecto_codigo,
        "porcentajes_estado": dict(regla.porcentajes_estado or PORCENTAJES_AVANCE_DEFECTO),
        "hitos_defecto": list(regla.hitos_defecto or HITOS_DEFECTO),
        "actualizado_en": regla.actualizado_en.isoformat(),
    }


def obtener_o_crear_regla(proyecto_codigo: str) -> ReglaAvanceProyecto:
    proy = str(proyecto_codigo or "").strip()
    if not proy:
        raise ErrorPlanificacion("El código de proyecto es obligatorio.")
    regla, _ = ReglaAvanceProyecto.objects.get_or_create(
        proyecto_codigo=proy,
        defaults={
            "porcentajes_estado": dict(PORCENTAJES_AVANCE_DEFECTO),
            "hitos_defecto": [dict(h) for h in HITOS_DEFECTO],
        },
    )
    return regla


@transaction.atomic
def actualizar_regla_avance(
    proyecto_codigo: str,
    datos: dict[str, Any],
    *,
    identidad: Any = None,
    motivo: str = "",
) -> dict[str, Any]:
    regla = obtener_o_crear_regla(proyecto_codigo)
    antes = {
        "porcentajes_estado": dict(regla.porcentajes_estado or {}),
        "hitos_defecto": list(regla.hitos_defecto or []),
    }

    if "porcentajes_estado" in datos:
        regla.porcentajes_estado = _normalizar_porcentajes(datos["porcentajes_estado"])
    if "hitos_defecto" in datos:
        regla.hitos_defecto = _normalizar_hitos_defecto(datos["hitos_defecto"])
    regla.save()

    despues = {
        "porcentajes_estado": dict(regla.porcentajes_estado),
        "hitos_defecto": list(regla.hitos_defecto),
    }
    cambios = calcular_cambios(
        antes,
        despues,
        etiquetas={
            "porcentajes_estado": "Porcentajes de avance por estado",
            "hitos_defecto": "Hitos estándar del proyecto",
        },
    )
    if cambios:
        registrar_cambio(
            objeto=regla,
            accion="regla_actualizada",
            resumen=f"Actualizó la regla de avance de {regla.proyecto_codigo}.",
            identidad=identidad,
            proyecto=regla.proyecto_codigo,
            cambios=cambios,
            motivo=motivo,
        )
    return serializar_regla(regla)
