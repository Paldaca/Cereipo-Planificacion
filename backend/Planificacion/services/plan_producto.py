"""Carga y consulta de horas presupuestadas y fechas por hito por producto (12.3, 12.4)."""

from __future__ import annotations

from decimal import Decimal, InvalidOperation
from typing import Any

from cereipo_sso.historial import calcular_cambios, registrar_cambio
from django.db import transaction
from fuente_documental.services import listar_productos_proyecto, obtener_producto_por_codigo

from ..models import PlanProducto, VersionLineaBase
from .errores import ErrorPlanificacion
from .hitos import normalizar_lista_hitos, serializar_hito, sincronizar_hitos_plan_producto
from .versiones import obtener_version_proyecto, serializar_version


def _parsear_horas(valor: Any) -> Decimal:
    if valor in (None, ""):
        return Decimal("0.00")
    try:
        dec = Decimal(str(valor))
    except (InvalidOperation, ValueError) as exc:
        raise ErrorPlanificacion("Las horas presupuestadas deben ser un valor numérico.") from exc
    if dec < Decimal("0"):
        raise ErrorPlanificacion("Las horas presupuestadas no pueden ser negativas.")
    return dec.quantize(Decimal("0.01"))


def serializar_plan_producto(plan: PlanProducto) -> dict[str, Any]:
    hitos = [serializar_hito(h) for h in plan.hitos.all()]
    fecha_inicio = min((h["fecha_planificada"] for h in hitos), default=None)
    fecha_fin = max((h["fecha_planificada"] for h in hitos), default=None)
    return {
        "id": plan.pk,
        "version_id": plan.version_id,
        "proyecto_codigo": plan.proyecto_codigo,
        "producto_codigo": plan.producto_codigo,
        "horas_presupuestadas": float(plan.horas_presupuestadas),
        "observaciones": plan.observaciones,
        "fecha_primer_hito": fecha_inicio,
        "fecha_fin_planificada": fecha_fin,
        "hitos": hitos,
        "actualizado_en": plan.actualizado_en.isoformat(),
    }


def _exigir_version_editable(proyecto_codigo: str, version_id: int) -> VersionLineaBase:
    version = (
        VersionLineaBase.objects.select_for_update()
        .filter(pk=version_id, proyecto_codigo=str(proyecto_codigo or "").strip())
        .first()
    )
    if version is None:
        raise ErrorPlanificacion("Versión de línea base no encontrada.", codigo="no_encontrada", status=404)
    if version.estado != VersionLineaBase.Estado.BORRADOR:
        raise ErrorPlanificacion(
            f"La versión {version.codigo} está {version.get_estado_display().lower()} y es inmutable; "
            "clona una nueva versión en borrador para modificar horas o fechas.",
            codigo="version_inmutable",
            status=409,
        )
    return version


@transaction.atomic
def guardar_plan_producto(
    proyecto_codigo: str,
    version_id: int,
    producto_codigo: str,
    *,
    horas_presupuestadas: Any,
    hitos: list[dict[str, Any]] | None = None,
    observaciones: str = "",
    identidad: Any = None,
    motivo: str = "",
) -> dict[str, Any]:
    """Asigna o actualiza horas presupuestadas e hitos para un producto en una versión borrador."""
    proy = str(proyecto_codigo or "").strip()
    cod = str(producto_codigo or "").strip()
    if not proy or not cod:
        raise ErrorPlanificacion("«proyecto_codigo» y «producto_codigo» son obligatorios.")

    version = _exigir_version_editable(proy, version_id)
    prod_fuente = obtener_producto_por_codigo(proy, cod)
    if prod_fuente is None:
        raise ErrorPlanificacion(
            f"El producto «{cod}» no existe en la fuente documental del proyecto «{proy}».",
            codigo="producto_no_encontrado",
            status=404,
        )
    if not prod_fuente.get("activo", True):
        raise ErrorPlanificacion(
            f"El producto «{cod}» está {prod_fuente.get('estado')} y no puede incluirse en la línea base.",
            codigo="producto_inactivo",
            status=409,
        )

    horas = _parsear_horas(horas_presupuestadas)
    hitos_norm = normalizar_lista_hitos(proy, hitos) if hitos is not None else None
    if hitos_norm is not None and not hitos_norm:
        raise ErrorPlanificacion("Cada producto planificado debe tener al menos un hito con fecha planificada.")

    existente = PlanProducto.objects.filter(version=version, producto_codigo=cod).prefetch_related("hitos").first()
    antes = (
        {
            "horas_presupuestadas": str(existente.horas_presupuestadas),
            "observaciones": existente.observaciones,
            "hitos": [
                {
                    "codigo": h.codigo_hito,
                    "fecha": h.fecha_planificada.isoformat(),
                    "peso": str(h.peso_pct),
                }
                for h in existente.hitos.all()
            ],
        }
        if existente
        else {}
    )

    if existente is None:
        if hitos_norm is None:
            raise ErrorPlanificacion("Debes indicar al menos un hito con fecha planificada para programar el producto.")
        plan = PlanProducto.objects.create(
            version=version,
            proyecto_codigo=proy,
            producto_codigo=cod,
            horas_presupuestadas=horas,
            observaciones=str(observaciones or "").strip(),
        )
    else:
        plan = existente
        plan.horas_presupuestadas = horas
        if observaciones is not None:
            plan.observaciones = str(observaciones).strip()
        plan.save()

    if hitos_norm is not None:
        sincronizar_hitos_plan_producto(plan, hitos_norm)

    plan = PlanProducto.objects.prefetch_related("hitos").get(pk=plan.pk)
    despues = {
        "horas_presupuestadas": str(plan.horas_presupuestadas),
        "observaciones": plan.observaciones,
        "hitos": [
            {
                "codigo": h.codigo_hito,
                "fecha": h.fecha_planificada.isoformat(),
                "peso": str(h.peso_pct),
            }
            for h in plan.hitos.all()
        ],
    }
    cambios = calcular_cambios(
        antes,
        despues,
        etiquetas={
            "horas_presupuestadas": "Horas presupuestadas",
            "observaciones": "Observaciones",
            "hitos": "Hitos planificados",
        },
    )
    if cambios:
        registrar_cambio(
            objeto=plan,
            accion="plan_creado" if not antes else "plan_actualizado",
            resumen=f"{'Programó' if not antes else 'Actualizó'} {cod} en {version.codigo} ({plan.horas_presupuestadas} h).",
            identidad=identidad,
            proyecto=proy,
            cambios=cambios,
            motivo=motivo,
        )
    return serializar_plan_producto(plan)


@transaction.atomic
def guardar_lote_productos(
    proyecto_codigo: str,
    version_id: int,
    items: list[dict[str, Any]],
    *,
    identidad: Any = None,
    motivo: str = "",
) -> list[dict[str, Any]]:
    if not isinstance(items, list) or not items:
        raise ErrorPlanificacion("Debes enviar una lista no vacía de productos para programar.")
    guardados = []
    for item in items:
        if not isinstance(item, dict):
            raise ErrorPlanificacion("Cada elemento del lote debe ser un objeto JSON.")
        guardados.append(
            guardar_plan_producto(
                proyecto_codigo,
                version_id,
                str(item.get("producto_codigo") or item.get("codigo") or ""),
                horas_presupuestadas=item.get("horas_presupuestadas"),
                hitos=item.get("hitos"),
                observaciones=str(item.get("observaciones") or ""),
                identidad=identidad,
                motivo=motivo,
            )
        )
    return guardados


def listar_plan_proyecto(
    proyecto_codigo: str,
    *,
    version_id: int | None = None,
) -> dict[str, Any]:
    """Devuelve todos los productos activos del proyecto cruzados con la versión de línea base seleccionada."""
    proy = str(proyecto_codigo or "").strip()
    productos_fuente = listar_productos_proyecto(proy, solo_activos=True)
    version = obtener_version_proyecto(proy, version_id=version_id)

    planes_por_codigo: dict[str, dict[str, Any]] = {}
    if version is not None:
        qs = PlanProducto.objects.filter(version=version).prefetch_related("hitos")
        for plan in qs:
            planes_por_codigo[plan.producto_codigo] = serializar_plan_producto(plan)

    filas: list[dict[str, Any]] = []
    sin_linea_base = 0
    horas_totales = 0.0
    for prod in productos_fuente:
        cod = prod["codigo"]
        plan = planes_por_codigo.get(cod)
        tiene_lb = bool(plan and plan["horas_presupuestadas"] > 0 and plan["hitos"])
        if not tiene_lb:
            sin_linea_base += 1
        if plan:
            horas_totales += plan["horas_presupuestadas"]
        filas.append(
            {
                **prod,
                "tiene_linea_base": tiene_lb,
                "plan": plan,
            }
        )

    return {
        "proyecto_codigo": proy,
        "version": serializar_version(version) if version is not None else None,
        "resumen": {
            "total_productos": len(filas),
            "con_linea_base": len(filas) - sin_linea_base,
            "sin_linea_base": sin_linea_base,
            "horas_totales": round(horas_totales, 2),
        },
        "productos": filas,
    }
