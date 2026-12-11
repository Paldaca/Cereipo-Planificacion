"""Gestión de versiones inmutables de línea base (12.4)."""

from __future__ import annotations

from typing import Any

from cereipo_sso.historial import calcular_cambios, registrar_cambio
from django.db import transaction
from django.db.models import Max
from django.utils import timezone

from ..models import HitoPlanificado, PlanProducto, VersionLineaBase
from .errores import ErrorPlanificacion, extraer_actor


def serializar_version(version: VersionLineaBase, *, incluir_conteos: bool = True) -> dict[str, Any]:
    datos: dict[str, Any] = {
        "id": version.pk,
        "codigo": version.codigo,
        "numero": version.numero,
        "proyecto_codigo": version.proyecto_codigo,
        "nombre": version.nombre,
        "motivo_cambio": version.motivo_cambio,
        "estado": version.estado,
        "creada_por_persona_id": version.creada_por_persona_id,
        "creada_por_nombre": version.creada_por_nombre,
        "publicada_en": version.publicada_en.isoformat() if version.publicada_en else None,
        "publicada_por_persona_id": version.publicada_por_persona_id,
        "publicada_por_nombre": version.publicada_por_nombre,
        "creada_en": version.creada_en.isoformat(),
        "actualizado_en": version.actualizado_en.isoformat(),
    }
    if incluir_conteos:
        planes = list(version.productos.all())
        datos["productos_planificados"] = len(planes)
        datos["horas_totales"] = float(sum(p.horas_presupuestadas for p in planes))
    return datos


def obtener_version_proyecto(
    proyecto_codigo: str,
    version_id: int | None = None,
) -> VersionLineaBase | None:
    proy = str(proyecto_codigo or "").strip()
    if version_id is not None:
        v = VersionLineaBase.objects.filter(pk=version_id, proyecto_codigo=proy).first()
        if v is None:
            raise ErrorPlanificacion("Versión de línea base no encontrada.", codigo="no_encontrada", status=404)
        return v
    return (
        VersionLineaBase.objects.filter(proyecto_codigo=proy, estado=VersionLineaBase.Estado.VIGENTE).first()
        or VersionLineaBase.objects.filter(proyecto_codigo=proy, estado=VersionLineaBase.Estado.BORRADOR)
        .order_by("-numero")
        .first()
        or VersionLineaBase.objects.filter(proyecto_codigo=proy).order_by("-numero").first()
    )


def listar_versiones(proyecto_codigo: str) -> list[dict[str, Any]]:
    proy = str(proyecto_codigo or "").strip()
    qs = VersionLineaBase.objects.filter(proyecto_codigo=proy).prefetch_related("productos").order_by("-numero")
    return [serializar_version(v) for v in qs]


@transaction.atomic
def crear_version_borrador(
    proyecto_codigo: str,
    *,
    nombre: str = "",
    motivo_cambio: str = "",
    clonar_de_id: int | None = None,
    identidad: Any = None,
) -> dict[str, Any]:
    """Crea una nueva versión en `borrador`, opcionalmente clonando productos e hitos de otra versión."""
    proy = str(proyecto_codigo or "").strip()
    if not proy:
        raise ErrorPlanificacion("El código de proyecto es obligatorio.")

    # Para evitar múltiples borradores abiertos simultáneos en el mismo proyecto
    if VersionLineaBase.objects.filter(proyecto_codigo=proy, estado=VersionLineaBase.Estado.BORRADOR).exists():
        raise ErrorPlanificacion(
            "Ya existe un borrador abierto para este proyecto; publícalo o edítalo antes de crear otro.",
            codigo="borrador_existente",
            status=409,
        )

    ultimo_num = VersionLineaBase.objects.filter(proyecto_codigo=proy).aggregate(m=Max("numero"))["m"] or 0
    siguiente_num = int(ultimo_num) + 1
    origen: VersionLineaBase | None = None
    if clonar_de_id is not None:
        origen = VersionLineaBase.objects.filter(pk=clonar_de_id, proyecto_codigo=proy).prefetch_related(
            "productos__hitos"
        ).first()
        if origen is None:
            raise ErrorPlanificacion("La versión de origen no existe en este proyecto.", codigo="no_encontrada", status=404)
    elif VersionLineaBase.objects.filter(proyecto_codigo=proy, estado=VersionLineaBase.Estado.VIGENTE).exists():
        origen = (
            VersionLineaBase.objects.filter(proyecto_codigo=proy, estado=VersionLineaBase.Estado.VIGENTE)
            .prefetch_related("productos__hitos")
            .first()
        )

    if origen is not None and not str(motivo_cambio or "").strip():
        raise ErrorPlanificacion("Debes indicar el motivo del cambio al crear una nueva versión de línea base.")

    actor_id, actor_nombre = extraer_actor(identidad)
    titulo = str(nombre or "").strip() or (
        "Línea base inicial" if siguiente_num == 1 else f"Revisión de línea base {siguiente_num}"
    )

    version = VersionLineaBase.objects.create(
        proyecto_codigo=proy,
        numero=siguiente_num,
        nombre=titulo[:160],
        motivo_cambio=str(motivo_cambio or "").strip(),
        estado=VersionLineaBase.Estado.BORRADOR,
        creada_por_persona_id=actor_id,
        creada_por_nombre=actor_nombre,
    )

    if origen is not None:
        for plan_orig in origen.productos.all():
            plan_nuevo = PlanProducto.objects.create(
                version=version,
                proyecto_codigo=proy,
                producto_codigo=plan_orig.producto_codigo,
                horas_presupuestadas=plan_orig.horas_presupuestadas,
                observaciones=plan_orig.observaciones,
            )
            for hito in plan_orig.hitos.all():
                HitoPlanificado.objects.create(
                    plan_producto=plan_nuevo,
                    codigo_hito=hito.codigo_hito,
                    nombre=hito.nombre,
                    fecha_planificada=hito.fecha_planificada,
                    peso_pct=hito.peso_pct,
                    orden=hito.orden,
                    es_hito_final=hito.es_hito_final,
                )

    registrar_cambio(
        objeto=version,
        accion="version_creada",
        resumen=(
            f"Creó {version.codigo} «{version.nombre}»"
            + (f" clonada desde {origen.codigo}." if origen else ".")
        ),
        identidad=identidad,
        proyecto=proy,
        motivo=version.motivo_cambio,
    )
    return serializar_version(version)


@transaction.atomic
def publicar_version(
    proyecto_codigo: str,
    version_id: int,
    *,
    motivo: str = "",
    identidad: Any = None,
) -> dict[str, Any]:
    """Publica un borrador como `vigente`, pasando la vigente anterior a `historica` (inmutable)."""
    proy = str(proyecto_codigo or "").strip()
    version = (
        VersionLineaBase.objects.select_for_update()
        .filter(pk=version_id, proyecto_codigo=proy)
        .prefetch_related("productos__hitos")
        .first()
    )
    if version is None:
        raise ErrorPlanificacion("Versión de línea base no encontrada.", codigo="no_encontrada", status=404)
    if version.estado != VersionLineaBase.Estado.BORRADOR:
        raise ErrorPlanificacion(
            f"Solo se puede publicar una versión en estado borrador (actual: {version.estado}).",
            codigo="estado_invalido",
            status=409,
        )
    if not version.productos.exists():
        raise ErrorPlanificacion(
            "No puedes publicar una línea base vacía: carga al menos un producto con horas y fechas.",
            codigo="linea_base_vacia",
        )

    motivo_final = str(motivo or version.motivo_cambio or "").strip()
    vigente_previa = (
        VersionLineaBase.objects.select_for_update()
        .filter(proyecto_codigo=proy, estado=VersionLineaBase.Estado.VIGENTE)
        .first()
    )
    if vigente_previa is not None:
        if not motivo_final:
            raise ErrorPlanificacion("Debes indicar el motivo del cambio al reemplazar la línea base vigente.")
        vigente_previa.estado = VersionLineaBase.Estado.HISTORICA
        vigente_previa.save(update_fields=["estado", "actualizado_en"])
        registrar_cambio(
            objeto=vigente_previa,
            accion="version_archivada",
            resumen=f"Pasó {vigente_previa.codigo} a histórica al publicar {version.codigo}.",
            identidad=identidad,
            proyecto=proy,
            cambios=[
                {
                    "campo": "estado",
                    "etiqueta": "Estado",
                    "antes": VersionLineaBase.Estado.VIGENTE,
                    "despues": VersionLineaBase.Estado.HISTORICA,
                }
            ],
            motivo=motivo_final,
        )

    actor_id, actor_nombre = extraer_actor(identidad)
    antes = {"estado": version.estado}
    version.estado = VersionLineaBase.Estado.VIGENTE
    if motivo_final:
        version.motivo_cambio = motivo_final
    version.publicada_en = timezone.now()
    version.publicada_por_persona_id = actor_id
    version.publicada_por_nombre = actor_nombre
    version.save()

    registrar_cambio(
        objeto=version,
        accion="version_publicada",
        resumen=f"Publicó {version.codigo} «{version.nombre}» como línea base vigente.",
        identidad=identidad,
        proyecto=proy,
        cambios=calcular_cambios(antes, {"estado": version.estado}, etiquetas={"estado": "Estado"}),
        motivo=motivo_final,
    )
    return serializar_version(version)


def comparar_versiones(
    proyecto_codigo: str,
    version_a_id: int,
    version_b_id: int,
) -> dict[str, Any]:
    """Compara horas y fecha final entre dos versiones de línea base del mismo proyecto."""
    proy = str(proyecto_codigo or "").strip()
    va = VersionLineaBase.objects.filter(pk=version_a_id, proyecto_codigo=proy).prefetch_related("productos__hitos").first()
    vb = VersionLineaBase.objects.filter(pk=version_b_id, proyecto_codigo=proy).prefetch_related("productos__hitos").first()
    if va is None or vb is None:
        raise ErrorPlanificacion("Alguna de las versiones a comparar no existe en este proyecto.", codigo="no_encontrada", status=404)

    def _mapa(ver: VersionLineaBase) -> dict[str, dict[str, Any]]:
        out: dict[str, dict[str, Any]] = {}
        for p in ver.productos.all():
            hitos = list(p.hitos.all())
            fecha_fin = max((h.fecha_planificada for h in hitos), default=None)
            out[p.producto_codigo] = {
                "horas": float(p.horas_presupuestadas),
                "fecha_fin": fecha_fin.isoformat() if fecha_fin else None,
            }
        return out

    ma = _mapa(va)
    mb = _mapa(vb)
    codigos = sorted(set(ma.keys()) | set(mb.keys()))
    diferencias: list[dict[str, Any]] = []
    for cod in codigos:
        da = ma.get(cod)
        db = mb.get(cod)
        if da != db:
            diferencias.append(
                {
                    "producto_codigo": cod,
                    "horas_a": da["horas"] if da else None,
                    "horas_b": db["horas"] if db else None,
                    "delta_horas": round((db["horas"] if db else 0.0) - (da["horas"] if da else 0.0), 2),
                    "fecha_fin_a": da["fecha_fin"] if da else None,
                    "fecha_fin_b": db["fecha_fin"] if db else None,
                }
            )
    return {
        "proyecto_codigo": proy,
        "version_a": serializar_version(va),
        "version_b": serializar_version(vb),
        "diferencias": diferencias,
    }
