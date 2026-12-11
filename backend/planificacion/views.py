"""Vistas DRF de `planificacion`: reglas de avance, versiones de línea base, horas, hitos e importación Excel (12.3, 12.4)."""

from __future__ import annotations

from cereipo_sso.drf import TieneIdentidad, permiso
from cereipo_sso.historial import historial_de, serializar_historial
from django.http import HttpResponse
from rest_framework import status
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from .services import (
    ErrorPlanificacion,
    actualizar_regla_avance,
    comparar_versiones,
    crear_version_borrador,
    generar_plantilla_excel,
    guardar_lote_productos,
    guardar_plan_producto,
    importar_linea_base_excel,
    listar_plan_proyecto,
    listar_versiones,
    obtener_o_crear_regla,
    publicar_version,
    serializar_regla,
)

PERMISO_VER = "planificacion:programacion:ver"
PERMISO_EDITAR = "planificacion:programacion:editar"
PERMISO_VERSIONAR = "planificacion:programacion:versionar"


def _error_response(exc: ErrorPlanificacion) -> Response:
    return Response({"error": exc.codigo, "mensaje": exc.mensaje}, status=exc.status)


@api_view(["GET", "PATCH"])
@permission_classes([TieneIdentidad, permiso(PERMISO_VER)])
def reglas_proyecto(request, proyecto: str):
    if request.method == "GET":
        try:
            regla = obtener_o_crear_regla(proyecto)
        except ErrorPlanificacion as exc:
            return _error_response(exc)
        return Response(serializar_regla(regla))

    identidad = getattr(request, "cereipo", None)
    if identidad is not None and not identidad.puede(PERMISO_EDITAR, proyecto=proyecto):
        return Response({"error": "sin-acceso"}, status=status.HTTP_403_FORBIDDEN)
    datos = request.data or {}
    try:
        actualizada = actualizar_regla_avance(
            proyecto,
            datos,
            identidad=identidad,
            motivo=str(datos.get("motivo") or ""),
        )
    except ErrorPlanificacion as exc:
        return _error_response(exc)
    return Response(actualizada)


@api_view(["GET", "POST"])
@permission_classes([TieneIdentidad, permiso(PERMISO_VER)])
def versiones_proyecto(request, proyecto: str):
    if request.method == "GET":
        return Response({"proyecto_codigo": proyecto, "versiones": listar_versiones(proyecto)})

    identidad = getattr(request, "cereipo", None)
    if identidad is not None and not identidad.puede(PERMISO_VERSIONAR, proyecto=proyecto):
        return Response({"error": "sin-acceso"}, status=status.HTTP_403_FORBIDDEN)
    datos = request.data or {}
    clonar_de = datos.get("clonar_de_id")
    try:
        clonar_id = int(clonar_de) if clonar_de not in (None, "") else None
        creada = crear_version_borrador(
            proyecto,
            nombre=str(datos.get("nombre") or ""),
            motivo_cambio=str(datos.get("motivo_cambio") or ""),
            clonar_de_id=clonar_id,
            identidad=identidad,
        )
    except (ValueError, TypeError):
        return Response({"error": "validacion", "mensaje": "«clonar_de_id» debe ser numérico."}, status=400)
    except ErrorPlanificacion as exc:
        return _error_response(exc)
    return Response(creada, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([TieneIdentidad, permiso(PERMISO_VERSIONAR)])
def publicar_version_proyecto(request, proyecto: str, version_id: int):
    datos = request.data or {}
    try:
        publicada = publicar_version(
            proyecto,
            version_id,
            motivo=str(datos.get("motivo") or ""),
            identidad=getattr(request, "cereipo", None),
        )
    except ErrorPlanificacion as exc:
        return _error_response(exc)
    return Response(publicada)


@api_view(["GET"])
@permission_classes([TieneIdentidad, permiso(PERMISO_VER)])
def comparar_versiones_proyecto(request, proyecto: str):
    a_raw = request.query_params.get("a")
    b_raw = request.query_params.get("b")
    try:
        version_a_id = int(str(a_raw))
        version_b_id = int(str(b_raw))
    except (TypeError, ValueError):
        return Response(
            {"error": "validacion", "mensaje": "Debes indicar parámetros numéricos «a» y «b»."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    try:
        resultado = comparar_versiones(proyecto, version_a_id, version_b_id)
    except ErrorPlanificacion as exc:
        return _error_response(exc)
    return Response(resultado)


@api_view(["GET"])
@permission_classes([TieneIdentidad, permiso(PERMISO_VER)])
def productos_linea_base(request, proyecto: str):
    version_raw = request.query_params.get("version_id")
    try:
        version_id = int(version_raw) if version_raw not in (None, "") else None
    except ValueError:
        return Response({"error": "validacion", "mensaje": "«version_id» debe ser numérico."}, status=400)
    try:
        datos = listar_plan_proyecto(proyecto, version_id=version_id)
    except ErrorPlanificacion as exc:
        return _error_response(exc)
    return Response(datos)


@api_view(["PUT", "POST"])
@permission_classes([TieneIdentidad, permiso(PERMISO_EDITAR)])
def guardar_productos_version(request, proyecto: str, version_id: int):
    datos = request.data or {}
    identidad = getattr(request, "cereipo", None)
    motivo = str(datos.get("motivo") or "")
    try:
        if "items" in datos:
            guardados = guardar_lote_productos(
                proyecto,
                version_id,
                datos.get("items") or [],
                identidad=identidad,
                motivo=motivo,
            )
            return Response({"actualizados": len(guardados), "productos": guardados})

        guardado = guardar_plan_producto(
            proyecto,
            version_id,
            str(datos.get("producto_codigo") or datos.get("codigo") or ""),
            horas_presupuestadas=datos.get("horas_presupuestadas"),
            hitos=datos.get("hitos"),
            observaciones=str(datos.get("observaciones") or ""),
            identidad=identidad,
            motivo=motivo,
        )
        return Response(guardado)
    except ErrorPlanificacion as exc:
        return _error_response(exc)


@api_view(["GET"])
@permission_classes([TieneIdentidad, permiso(PERMISO_VER)])
def descargar_plantilla_excel(request, proyecto: str, version_id: int):
    try:
        contenido = generar_plantilla_excel(proyecto, version_id=version_id)
    except ErrorPlanificacion as exc:
        return _error_response(exc)
    respuesta = HttpResponse(
        contenido,
        content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )
    respuesta["Content-Disposition"] = f'attachment; filename="linea_base_{proyecto}.xlsx"'
    return respuesta


@api_view(["POST"])
@permission_classes([TieneIdentidad, permiso(PERMISO_EDITAR)])
@parser_classes([MultiPartParser, FormParser, JSONParser])
def subir_excel_linea_base(request, proyecto: str, version_id: int):
    archivo = request.FILES.get("archivo")
    if archivo is None:
        return Response(
            {"error": "validacion", "mensaje": "Debes adjuntar un archivo .xlsx en el campo «archivo»."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    motivo = str(request.data.get("motivo") or "Importación desde Excel")
    try:
        resultado = importar_linea_base_excel(
            proyecto,
            version_id,
            archivo.read(),
            identidad=getattr(request, "cereipo", None),
            motivo=motivo,
        )
    except ErrorPlanificacion as exc:
        return _error_response(exc)
    return Response(resultado)


@api_view(["GET"])
@permission_classes([TieneIdentidad, permiso(PERMISO_VER)])
def historial_programacion(request, proyecto: str):
    objeto_tipo = str(request.query_params.get("objeto_tipo") or "").strip()
    objeto_id = str(request.query_params.get("objeto_id") or "").strip()
    limite_raw = request.query_params.get("limite") or 100
    try:
        limite = max(1, min(int(limite_raw), 250))
    except ValueError:
        limite = 100
    registros = historial_de(
        proyecto=proyecto,
        objeto_tipo=objeto_tipo,
        objeto_id=objeto_id,
        limite=limite,
    )
    return Response({"resultados": serializar_historial(registros)})
