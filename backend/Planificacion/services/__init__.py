"""Interfaz pública del paquete `planificacion.services` (D-19)."""

from .consultas import obtener_linea_base_para_control, obtener_regla_avance_proyecto
from .errores import ErrorPlanificacion
from .importacion_excel import generar_plantilla_excel, importar_linea_base_excel
from .plan_producto import guardar_lote_productos, guardar_plan_producto, listar_plan_proyecto
from .reglas_avance import actualizar_regla_avance, obtener_o_crear_regla, serializar_regla
from .versiones import (
    comparar_versiones,
    crear_version_borrador,
    listar_versiones,
    obtener_version_proyecto,
    publicar_version,
    serializar_version,
)

__all__ = [
    "ErrorPlanificacion",
    "actualizar_regla_avance",
    "comparar_versiones",
    "crear_version_borrador",
    "generar_plantilla_excel",
    "guardar_lote_productos",
    "guardar_plan_producto",
    "importar_linea_base_excel",
    "listar_plan_proyecto",
    "listar_versiones",
    "obtener_linea_base_para_control",
    "obtener_o_crear_regla",
    "obtener_regla_avance_proyecto",
    "obtener_version_proyecto",
    "publicar_version",
    "serializar_regla",
    "serializar_version",
]
