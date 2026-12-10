"""Reconciliación por instantánea y huella SHA-256 contra Control de Documentos (D-22, 12.1)."""

from __future__ import annotations

from typing import Any

from django.db import transaction
from django.utils import timezone
from cereipo_sso.feed import ErrorFeed, huella_instantanea, leer_instantanea_feed
from cereipo_sso.organizacion import con_organizacion

from ..models import (
    DictamenProyectado,
    EmisionProyectada,
    EstadoSincronizacion,
    ProductoProyectado,
)
from .feed_documentos import (
    ENTIDADES_DOCUMENTOS,
    ENTIDAD_DICTAMEN,
    ENTIDAD_EMITIDO,
    ENTIDAD_PRODUCTO,
    FUENTE_DOCUMENTOS,
    SERVICIO_FEED_DOCUMENTOS,
    aplicar_evento_dictamen,
    aplicar_evento_emision,
    aplicar_evento_producto,
    configuracion_feed_documentos,
)


def _registros_locales(entidad: str) -> list[dict[str, Any]]:
    if entidad == ENTIDAD_PRODUCTO:
        return [
            {
                "clave": f"{p.proyecto_codigo}:{p.producto_externo_id}",
                "activo": bool(p.activo),
                "datos": {
                    "producto_id": p.producto_externo_id,
                    "proyecto_codigo": p.proyecto_codigo,
                    "codigo": p.codigo,
                    "titulo": p.titulo,
                    "disciplina_codigo": p.disciplina_codigo,
                    "estado": p.estado,
                    "revision_actual": p.revision_actual,
                    "activo": bool(p.activo),
                },
            }
            for p in ProductoProyectado.objects.filter(origen=ProductoProyectado.Origen.FEED)
        ]
    if entidad == ENTIDAD_EMITIDO:
        return [
            {
                "clave": e.emision_externa_id,
                "activo": True,
                "datos": {
                    "emision_id": e.emision_externa_id,
                    "producto_id": e.producto_externo_id,
                    "producto_codigo": e.producto_codigo,
                    "proyecto_codigo": e.proyecto_codigo,
                    "disciplina_codigo": e.disciplina_codigo,
                    "transmittal_codigo": e.transmittal_codigo,
                    "revision": e.revision,
                    "proposito": e.proposito,
                    "fecha_efectiva": e.fecha_efectiva.isoformat(),
                },
            }
            for e in EmisionProyectada.objects.all()
        ]
    if entidad == ENTIDAD_DICTAMEN:
        return [
            {
                "clave": d.dictamen_externo_id,
                "activo": bool(d.es_vigente),
                "datos": {
                    "dictamen_id": d.dictamen_externo_id,
                    "producto_id": d.producto_externo_id,
                    "producto_codigo": d.producto_codigo,
                    "proyecto_codigo": d.proyecto_codigo,
                    "revision": d.revision,
                    "dictamen_codigo": d.dictamen_codigo,
                    "efecto": d.efecto,
                    "fecha_dictamen": d.fecha_dictamen.isoformat(),
                    "es_vigente": bool(d.es_vigente),
                },
            }
            for d in DictamenProyectado.objects.all()
        ]
    return []


def _descargar_instantanea_completa(
    entidad: str,
    organizacion_id: str,
    *,
    url: str,
    secreto: str,
) -> tuple[list[dict[str, Any]], str]:
    registros: list[dict[str, Any]] = []
    huella_remota = ""
    pagina = 1
    while True:
        datos = leer_instantanea_feed(
            entidad=entidad,
            organizacion_id=organizacion_id,
            pagina=pagina,
            fuente_url=url,
            servicio=SERVICIO_FEED_DOCUMENTOS,
            servicio_secreto=secreto,
        )
        huella_remota = str(datos.get("huella_sha256") or huella_remota)
        lote = list(datos.get("resultados") or [])
        registros.extend(lote)
        if not datos.get("hay_mas"):
            break
        pagina += 1
    return registros, huella_remota


def reconciliar_documentos(
    organizacion_id: str,
    *,
    entidades: tuple[str, ...] = ENTIDADES_DOCUMENTOS,
    fuente_url: str = "",
    servicio_secreto: str = "",
) -> dict[str, Any]:
    """Compara instantánea remota vs local por SHA-256 y corrige diferencias (D-22)."""
    org_id = str(organizacion_id or "").strip()
    url_cfg, secreto_cfg = configuracion_feed_documentos()
    url = (fuente_url or url_cfg).strip().rstrip("/")
    secreto = (servicio_secreto or secreto_cfg).strip()
    if not url or not secreto:
        raise ErrorFeed("Feed de Control de Documentos no configurado para reconciliación.")

    ahora = timezone.now()
    resultados: dict[str, Any] = {}
    aplicadores = {
        ENTIDAD_PRODUCTO: aplicar_evento_producto,
        ENTIDAD_EMITIDO: aplicar_evento_emision,
        ENTIDAD_DICTAMEN: aplicar_evento_dictamen,
    }

    with con_organizacion(org_id):
        for entidad in entidades:
            remotos, huella_remota = _descargar_instantanea_completa(
                entidad, org_id, url=url, secreto=secreto
            )
            huella_local = huella_instantanea(_registros_locales(entidad))
            corregidos = 0
            if huella_local != huella_remota:
                aplicar = aplicadores[entidad]
                with transaction.atomic():
                    for reg in remotos:
                        aplicar({"payload": reg.get("datos") or {}})
                        corregidos += 1
                huella_local = huella_instantanea(_registros_locales(entidad))

            EstadoSincronizacion.objects.update_or_create(
                fuente=FUENTE_DOCUMENTOS,
                entidad=entidad,
                defaults={
                    "ultima_reconciliacion_en": ahora,
                    "sincronizado_hasta": ahora,
                    "ultima_huella_sha256": huella_remota,
                    "ultimo_error": "",
                },
            )
            resultados[entidad] = {
                "coincide": huella_local == huella_remota,
                "corregidos": corregidos,
                "conteo_remoto": len(remotos),
                "huella_remota": huella_remota,
            }

    return {
        "organizacion_id": org_id,
        "reconciliado_en": ahora.isoformat(),
        "entidades": resultados,
    }
