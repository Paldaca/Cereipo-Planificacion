"""Consumo incremental del feed de Control de Documentos vía `ConsumidorFeed` (D-22, 12.1)."""

from __future__ import annotations

import os
from datetime import date
from typing import Any

from django.utils import timezone
from cereipo_sso.feed import ConsumidorFeed, ErrorFeed, leer_cambios_feed
from cereipo_sso.organizacion import con_organizacion

from ..models import (
    DictamenProyectado,
    EmisionProyectada,
    EstadoSincronizacion,
    ProductoProyectado,
)

FUENTE_DOCUMENTOS = "documentos"
SERVICIO_FEED_DOCUMENTOS = "feed-documentos"
ENTIDAD_PRODUCTO = "documentos.producto"
ENTIDAD_EMITIDO = "documentos.emitido"
ENTIDAD_DICTAMEN = "documentos.dictamen_registrado"
ENTIDADES_DOCUMENTOS = (ENTIDAD_PRODUCTO, ENTIDAD_EMITIDO, ENTIDAD_DICTAMEN)


def configuracion_feed_documentos() -> tuple[str, str]:
    url = os.getenv("CEREIPO_DOCUMENTOS_API_URL", "").strip().rstrip("/")
    secreto = os.getenv("CEREIPO_DOCUMENTOS_FEED_SECRETO", "").strip()
    return url, secreto


def feed_documentos_configurado() -> bool:
    url, secreto = configuracion_feed_documentos()
    return bool(url and secreto)


def _parsear_fecha(valor: str) -> date:
    return date.fromisoformat(str(valor).strip()[:10])


def _recalcular_estado_documental(prod: ProductoProyectado) -> None:
    ultimo_dict = (
        DictamenProyectado.objects.filter(
            proyecto_codigo=prod.proyecto_codigo,
            producto_codigo=prod.codigo,
            es_vigente=True,
        )
        .order_by("-fecha_dictamen", "-id")
        .first()
    )
    ultima_em = (
        EmisionProyectada.objects.filter(
            proyecto_codigo=prod.proyecto_codigo,
            producto_codigo=prod.codigo,
        )
        .order_by("-fecha_efectiva", "-id")
        .first()
    )

    prod.ultima_emision_fecha = ultima_em.fecha_efectiva if ultima_em else None
    prod.ultimo_transmittal = ultima_em.transmittal_codigo if ultima_em else ""

    if ultimo_dict:
        prod.ultimo_dictamen_codigo = ultimo_dict.dictamen_codigo
        prod.ultimo_dictamen_efecto = ultimo_dict.efecto
        prod.ultimo_dictamen_fecha = ultimo_dict.fecha_dictamen
        if ultimo_dict.efecto == DictamenProyectado.Efecto.CIERRA_CICLO:
            prod.estado_documental = ProductoProyectado.EstadoDocumental.APROBADO
        elif ultimo_dict.efecto == DictamenProyectado.Efecto.EXIGE_NUEVA_REVISION:
            prod.estado_documental = ProductoProyectado.EstadoDocumental.OBSERVADO
        else:
            prod.estado_documental = ProductoProyectado.EstadoDocumental.EMITIDO
    elif ultima_em:
        prod.ultimo_dictamen_codigo = ""
        prod.ultimo_dictamen_efecto = ""
        prod.ultimo_dictamen_fecha = None
        prod.estado_documental = ProductoProyectado.EstadoDocumental.EMITIDO
    elif prod.revision_actual:
        prod.estado_documental = ProductoProyectado.EstadoDocumental.EN_REVISION
    else:
        prod.estado_documental = ProductoProyectado.EstadoDocumental.SIN_INICIAR


def aplicar_evento_producto(ev: dict[str, Any]) -> ProductoProyectado:
    payload = dict(ev.get("payload") or {})
    proyecto = str(payload["proyecto_codigo"]).strip()
    codigo = str(payload["codigo"]).strip()
    externo_id = str(payload["producto_id"]).strip()
    estado = str(payload.get("estado") or ProductoProyectado.Estado.ACTIVO).strip()
    activo = bool(payload.get("activo", estado == ProductoProyectado.Estado.ACTIVO))

    existente = (
        ProductoProyectado.objects.filter(proyecto_codigo=proyecto, producto_externo_id=externo_id).first()
        or ProductoProyectado.objects.filter(proyecto_codigo=proyecto, codigo=codigo).first()
    )
    if existente is None:
        prod = ProductoProyectado(
            proyecto_codigo=proyecto,
            producto_externo_id=externo_id,
            codigo=codigo,
            titulo=str(payload["titulo"]).strip(),
            disciplina_codigo=str(payload.get("disciplina_codigo") or "").strip().upper(),
            estado=estado,
            revision_actual=str(payload.get("revision_actual") or "").strip(),
            activo=activo,
            origen=ProductoProyectado.Origen.FEED,
        )
    else:
        prod = existente
        prod.producto_externo_id = externo_id
        prod.codigo = codigo
        prod.titulo = str(payload["titulo"]).strip()
        prod.disciplina_codigo = str(payload.get("disciplina_codigo") or "").strip().upper()
        prod.estado = estado
        prod.revision_actual = str(payload.get("revision_actual") or "").strip()
        prod.activo = activo
        prod.origen = ProductoProyectado.Origen.FEED

    _recalcular_estado_documental(prod)
    prod.save()
    return prod


def aplicar_evento_emision(ev: dict[str, Any]) -> EmisionProyectada:
    payload = dict(ev.get("payload") or {})
    emision, _ = EmisionProyectada.objects.update_or_create(
        emision_externa_id=str(payload["emision_id"]).strip(),
        defaults={
            "proyecto_codigo": str(payload["proyecto_codigo"]).strip(),
            "producto_externo_id": str(payload["producto_id"]).strip(),
            "producto_codigo": str(payload["producto_codigo"]).strip(),
            "disciplina_codigo": str(payload.get("disciplina_codigo") or "").strip().upper(),
            "transmittal_codigo": str(payload["transmittal_codigo"]).strip(),
            "revision": str(payload["revision"]).strip(),
            "proposito": str(payload.get("proposito") or "").strip(),
            "fecha_efectiva": _parsear_fecha(payload["fecha_efectiva"]),
        },
    )
    prod = (
        ProductoProyectado.objects.filter(
            proyecto_codigo=emision.proyecto_codigo,
            producto_externo_id=emision.producto_externo_id,
        ).first()
        or ProductoProyectado.objects.filter(
            proyecto_codigo=emision.proyecto_codigo,
            codigo=emision.producto_codigo,
        ).first()
    )
    if prod is not None:
        _recalcular_estado_documental(prod)
        prod.save(
            update_fields=[
                "estado_documental",
                "ultima_emision_fecha",
                "ultimo_transmittal",
                "ultimo_dictamen_codigo",
                "ultimo_dictamen_efecto",
                "ultimo_dictamen_fecha",
                "actualizado_en",
            ]
        )
    return emision


def aplicar_evento_dictamen(ev: dict[str, Any]) -> DictamenProyectado:
    payload = dict(ev.get("payload") or {})
    dictamen, _ = DictamenProyectado.objects.update_or_create(
        dictamen_externo_id=str(payload["dictamen_id"]).strip(),
        defaults={
            "proyecto_codigo": str(payload["proyecto_codigo"]).strip(),
            "producto_externo_id": str(payload["producto_id"]).strip(),
            "producto_codigo": str(payload["producto_codigo"]).strip(),
            "revision": str(payload["revision"]).strip(),
            "dictamen_codigo": str(payload["dictamen_codigo"]).strip(),
            "efecto": str(payload["efecto"]).strip(),
            "fecha_dictamen": _parsear_fecha(payload["fecha_dictamen"]),
            "es_vigente": bool(payload.get("es_vigente", True)),
        },
    )
    prod = (
        ProductoProyectado.objects.filter(
            proyecto_codigo=dictamen.proyecto_codigo,
            producto_externo_id=dictamen.producto_externo_id,
        ).first()
        or ProductoProyectado.objects.filter(
            proyecto_codigo=dictamen.proyecto_codigo,
            codigo=dictamen.producto_codigo,
        ).first()
    )
    if prod is not None:
        _recalcular_estado_documental(prod)
        prod.save(
            update_fields=[
                "estado_documental",
                "ultima_emision_fecha",
                "ultimo_transmittal",
                "ultimo_dictamen_codigo",
                "ultimo_dictamen_efecto",
                "ultimo_dictamen_fecha",
                "actualizado_en",
            ]
        )
    return dictamen


_APLICADORES = {
    ENTIDAD_PRODUCTO: aplicar_evento_producto,
    ENTIDAD_EMITIDO: aplicar_evento_emision,
    ENTIDAD_DICTAMEN: aplicar_evento_dictamen,
}


def sincronizar_documentos(
    organizacion_id: str,
    *,
    entidades: tuple[str, ...] = ENTIDADES_DOCUMENTOS,
    fuente_url: str = "",
    servicio_secreto: str = "",
) -> dict[str, Any]:
    """Sincroniza el feed de Control de Documentos para una organización (idempotente)."""
    org_id = str(organizacion_id or "").strip()
    if not org_id:
        raise ErrorFeed("Se requiere organizacion_id para sincronizar Control de Documentos.")

    url_cfg, secreto_cfg = configuracion_feed_documentos()
    url = (fuente_url or url_cfg).strip().rstrip("/")
    secreto = (servicio_secreto or secreto_cfg).strip()
    if not url or not secreto:
        raise ErrorFeed(
            "Feed de Control de Documentos no configurado (CEREIPO_DOCUMENTOS_API_URL / CEREIPO_DOCUMENTOS_FEED_SECRETO)."
        )

    resumen: dict[str, Any] = {}
    ahora = timezone.now()
    for entidad in entidades:
        aplicador = _APLICADORES[entidad]
        consumidor = ConsumidorFeed(
            fuente=f"{FUENTE_DOCUMENTOS}:{org_id}",
            entidad=entidad,
            organizaciones_permitidas={org_id},
            fuente_url=url,
            servicio=SERVICIO_FEED_DOCUMENTOS,
            servicio_secreto=secreto,
            organizacion_id=org_id,
        )
        try:
            res = consumidor.sincronizar(aplicador)
        except Exception as exc:
            with con_organizacion(org_id):
                EstadoSincronizacion.objects.update_or_create(
                    fuente=FUENTE_DOCUMENTOS,
                    entidad=entidad,
                    defaults={"ultimo_error": str(exc)[:2000]},
                )
            raise

        with con_organizacion(org_id):
            EstadoSincronizacion.objects.update_or_create(
                fuente=FUENTE_DOCUMENTOS,
                entidad=entidad,
                defaults={
                    "ultimo_cursor": res.cursor,
                    "cursor_maximo": res.cursor_maximo,
                    "atraso_estimado": res.atraso_estimado,
                    "sincronizado_hasta": ahora,
                    "ultimo_error": "",
                },
            )
        resumen[entidad] = {
            "procesados": res.procesados,
            "omitidos_duplicados": res.omitidos_duplicados,
            "cursor": res.cursor,
            "cursor_maximo": res.cursor_maximo,
            "atraso_estimado": res.atraso_estimado,
        }
    return {
        "organizacion_id": org_id,
        "sincronizado_hasta": ahora.isoformat(),
        "entidades": resumen,
    }


def consultar_cursor_remoto(
    organizacion_id: str,
    *,
    fuente_url: str = "",
    servicio_secreto: str = "",
) -> dict[str, Any]:
    """Consulta liviana del cursor remoto por entidad para verificación §9.1 antes de cerrar un corte."""
    org_id = str(organizacion_id or "").strip()
    url_cfg, secreto_cfg = configuracion_feed_documentos()
    url = (fuente_url or url_cfg).strip().rstrip("/")
    secreto = (servicio_secreto or secreto_cfg).strip()
    if not url or not secreto:
        return {"disponible": False, "motivo": "no_configurado", "entidades": {}}

    estado_entidades: dict[str, Any] = {}
    with con_organizacion(org_id):
        locales = {
            e.entidad: e
            for e in EstadoSincronizacion.objects.filter(fuente=FUENTE_DOCUMENTOS)
        }
    for entidad in ENTIDADES_DOCUMENTOS:
        local = locales.get(entidad)
        cursor_local = local.ultimo_cursor if local else "0"
        resp = leer_cambios_feed(
            entidad=entidad,
            desde=cursor_local,
            limite=1,
            fuente_url=url,
            servicio=SERVICIO_FEED_DOCUMENTOS,
            servicio_secreto=secreto,
            organizacion_id=org_id,
        )
        atrasado = bool(resp.resultados) or (int(resp.cursor_maximo or 0) > int(cursor_local or 0))
        estado_entidades[entidad] = {
            "cursor_local": cursor_local,
            "cursor_remoto": resp.cursor_maximo,
            "atrasado": atrasado,
        }
    return {
        "disponible": True,
        "requiere_sincronizacion": any(v["atrasado"] for v in estado_entidades.values()),
        "entidades": estado_entidades,
    }
