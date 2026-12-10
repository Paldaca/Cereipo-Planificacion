"""Interfaz pública del paquete `fuente_documental.services` (D-19)."""

from .consultas import (
    determinar_modo_operacion_proyecto,
    listar_productos_proyecto,
    obtener_estado_sincronizacion,
    obtener_producto_por_codigo,
    serializar_producto,
)
from .feed_documentos import (
    ENTIDADES_DOCUMENTOS,
    ENTIDAD_DICTAMEN,
    ENTIDAD_EMITIDO,
    ENTIDAD_PRODUCTO,
    consultar_cursor_remoto,
    feed_documentos_configurado,
    sincronizar_documentos,
)
from .reconciliacion import reconciliar_documentos
from .respaldo_manual import (
    ErrorFuenteDocumental,
    crear_o_actualizar_producto_manual,
    registrar_avance_manual,
)

__all__ = [
    "ENTIDADES_DOCUMENTOS",
    "ENTIDAD_DICTAMEN",
    "ENTIDAD_EMITIDO",
    "ENTIDAD_PRODUCTO",
    "ErrorFuenteDocumental",
    "consultar_cursor_remoto",
    "crear_o_actualizar_producto_manual",
    "determinar_modo_operacion_proyecto",
    "feed_documentos_configurado",
    "listar_productos_proyecto",
    "obtener_estado_sincronizacion",
    "obtener_producto_por_codigo",
    "reconciliar_documentos",
    "registrar_avance_manual",
    "serializar_producto",
    "sincronizar_documentos",
]
