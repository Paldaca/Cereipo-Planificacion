"""Respaldo manual autónomo D-24 (12.6): alta de productos y avance manual cuando no hay feed."""

from __future__ import annotations

from decimal import Decimal, InvalidOperation
from typing import Any

from django.db import transaction

from ..models import ProductoProyectado


class ErrorFuenteDocumental(Exception):
    def __init__(self, mensaje: str, *, codigo: str = "validacion", status: int = 400):
        super().__init__(mensaje)
        self.mensaje = mensaje
        self.codigo = codigo
        self.status = status


def _parsear_porcentaje(valor: Any) -> Decimal | None:
    if valor in (None, ""):
        return None
    try:
        dec = Decimal(str(valor))
    except (InvalidOperation, ValueError) as exc:
        raise ErrorFuenteDocumental("El porcentaje de avance debe ser numérico.") from exc
    if dec < Decimal("0") or dec > Decimal("100"):
        raise ErrorFuenteDocumental("El porcentaje de avance manual debe estar entre 0 y 100.")
    return dec.quantize(Decimal("0.01"))


@transaction.atomic
def crear_o_actualizar_producto_manual(
    proyecto_codigo: str,
    datos: dict[str, Any],
) -> ProductoProyectado:
    """Crea o edita un producto bajo respaldo manual (D-24). Nunca pisa atributos de un producto del feed (D-28)."""
    proyecto = str(proyecto_codigo or "").strip()
    codigo = str(datos.get("codigo") or "").strip().upper()
    titulo = str(datos.get("titulo") or "").strip()
    if not proyecto or not codigo or not titulo:
        raise ErrorFuenteDocumental("«proyecto_codigo», «codigo» y «titulo» son obligatorios.")

    existente = ProductoProyectado.objects.filter(proyecto_codigo=proyecto, codigo=codigo).first()
    if existente is not None and existente.origen == ProductoProyectado.Origen.FEED:
        raise ErrorFuenteDocumental(
            f"El producto «{codigo}» proviene del feed de Control de Documentos y es de solo lectura (D-28).",
            codigo="solo_lectura_d28",
            status=409,
        )

    disciplina = str(datos.get("disciplina_codigo") or "").strip().upper()[:40]
    estado = str(datos.get("estado") or ProductoProyectado.Estado.ACTIVO).strip()
    if estado not in ProductoProyectado.Estado.values:
        raise ErrorFuenteDocumental(f"Estado no válido: «{estado}».")
    avance_pct = _parsear_porcentaje(datos.get("avance_manual_pct"))

    prod, _ = ProductoProyectado.objects.update_or_create(
        proyecto_codigo=proyecto,
        codigo=codigo,
        defaults={
            "titulo": titulo[:255],
            "disciplina_codigo": disciplina,
            "estado": estado,
            "activo": estado == ProductoProyectado.Estado.ACTIVO,
            "origen": ProductoProyectado.Origen.MANUAL,
            "avance_manual_pct": avance_pct,
        },
    )
    return prod


@transaction.atomic
def registrar_avance_manual(
    proyecto_codigo: str,
    codigo: str,
    avance_pct: Any,
) -> ProductoProyectado:
    """Registra avance manual en modo básico D-24 (solo para productos de origen manual)."""
    proyecto = str(proyecto_codigo or "").strip()
    cod = str(codigo or "").strip().upper()
    prod = ProductoProyectado.objects.filter(proyecto_codigo=proyecto, codigo=cod).first()
    if prod is None:
        raise ErrorFuenteDocumental("Producto no encontrado.", codigo="no_encontrado", status=404)
    if prod.origen == ProductoProyectado.Origen.FEED:
        raise ErrorFuenteDocumental(
            "El avance de un producto sincronizado desde Control de Documentos se calcula desde sus eventos (D-28).",
            codigo="solo_lectura_d28",
            status=409,
        )
    pct = _parsear_porcentaje(avance_pct)
    if pct is None:
        raise ErrorFuenteDocumental("Debes indicar un porcentaje de avance entre 0 y 100.")
    prod.avance_manual_pct = pct
    prod.save(update_fields=["avance_manual_pct", "actualizado_en"])
    return prod
