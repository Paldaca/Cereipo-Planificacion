"""Generación de plantilla e importación masiva .xlsx de horas y hitos por línea base (12.3)."""

from __future__ import annotations

import io
from datetime import date, datetime
from typing import Any

import openpyxl
from openpyxl.styles import Font, PatternFill
from django.db import transaction

from fuente_documental.services import listar_productos_proyecto

from .errores import ErrorPlanificacion
from .plan_producto import guardar_plan_producto, listar_plan_proyecto
from .reglas_avance import obtener_o_crear_regla


def _parsear_celda_fecha(valor: Any) -> str:
    if isinstance(valor, datetime):
        return valor.date().isoformat()
    if isinstance(valor, date):
        return valor.isoformat()
    txt = str(valor or "").strip()
    if not txt:
        return ""
    if len(txt) >= 10 and txt[4] == "-" and txt[7] == "-":
        return txt[:10]
    for fmt in ("%d/%m/%Y", "%d-%m-%Y"):
        try:
            return datetime.strptime(txt, fmt).date().isoformat()
        except ValueError:
            continue
    return txt


def generar_plantilla_excel(proyecto_codigo: str, *, version_id: int | None = None) -> bytes:
    """Genera un `.xlsx` pre-poblado con los productos del proyecto y columnas para horas y cada hito estándar."""
    proy = str(proyecto_codigo or "").strip()
    regla = obtener_o_crear_regla(proy)
    hitos_std = list(regla.hitos_defecto or [])
    panorama = listar_plan_proyecto(proy, version_id=version_id)

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "LineaBase"

    encabezados = ["Código", "Título", "Disciplina", "Horas presupuestadas", "Observaciones"]
    for h in hitos_std:
        encabezados.append(f"Hito {h['codigo']} ({h['nombre']}) [AAAA-MM-DD]")

    ws.append(encabezados)
    header_fill = PatternFill(start_color="0D9488", end_color="0D9488", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF")
    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = header_font

    for item in panorama["productos"]:
        plan = item.get("plan") or {}
        hitos_mapa = {h["codigo_hito"]: h["fecha_planificada"] for h in plan.get("hitos", [])}
        fila = [
            item["codigo"],
            item["titulo"],
            item["disciplina_codigo"],
            plan.get("horas_presupuestadas", 0),
            plan.get("observaciones", ""),
        ]
        for h in hitos_std:
            fila.append(hitos_mapa.get(h["codigo"], ""))
        ws.append(fila)

    for col in ws.columns:
        max_len = max((len(str(c.value or "")) for c in col), default=12)
        ws.column_dimensions[col[0].column_letter].width = min(max(max_len + 4, 14), 45)

    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()


@transaction.atomic
def importar_linea_base_excel(
    proyecto_codigo: str,
    version_id: int,
    archivo_bytes: bytes,
    *,
    identidad: Any = None,
    motivo: str = "Importación desde Excel",
) -> dict[str, Any]:
    """Importa horas y fechas por hito desde un archivo `.xlsx` sobre una versión en borrador."""
    proy = str(proyecto_codigo or "").strip()
    if not archivo_bytes:
        raise ErrorPlanificacion("El archivo Excel está vacío.")
    try:
        wb = openpyxl.load_workbook(io.BytesIO(archivo_bytes), data_only=True)
    except Exception as exc:
        raise ErrorPlanificacion("No se pudo leer el archivo Excel (.xlsx válido requerido).") from exc

    ws = wb.active
    filas = list(ws.iter_rows(values_only=True))
    if len(filas) < 2:
        raise ErrorPlanificacion("El archivo Excel no contiene filas de datos.")

    regla = obtener_o_crear_regla(proy)
    hitos_std = list(regla.hitos_defecto or [])
    codigos_validos = {p["codigo"] for p in listar_productos_proyecto(proy, solo_activos=True)}

    encabezados = [str(c or "").strip() for c in filas[0]]
    col_codigo = 0
    col_horas = 3
    col_obs = 4
    cols_hitos: list[tuple[int, dict[str, Any]]] = []
    for idx_h, h in enumerate(hitos_std):
        col_idx = 5 + idx_h
        if col_idx < len(encabezados):
            cols_hitos.append((col_idx, h))

    actualizados = 0
    errores: list[dict[str, Any]] = []
    for num_fila, fila in enumerate(filas[1:], start=2):
        codigo = str(fila[col_codigo] or "").strip() if len(fila) > col_codigo else ""
        if not codigo:
            continue
        if codigo not in codigos_validos:
            errores.append({"fila": num_fila, "codigo": codigo, "error": "Producto no existe o está inactivo en el proyecto."})
            continue

        horas = fila[col_horas] if len(fila) > col_horas else 0
        obs = str(fila[col_obs] or "").strip() if len(fila) > col_obs else ""
        hitos_fila: list[dict[str, Any]] = []
        for col_idx, h_std in cols_hitos:
            val_fecha = fila[col_idx] if len(fila) > col_idx else None
            fecha_iso = _parsear_celda_fecha(val_fecha)
            if fecha_iso:
                hitos_fila.append(
                    {
                        "codigo_hito": h_std["codigo"],
                        "nombre": h_std["nombre"],
                        "fecha_planificada": fecha_iso,
                        "peso_pct": h_std["peso_pct"],
                        "orden": h_std["orden"],
                        "es_hito_final": h_std["es_hito_final"],
                    }
                )
        if not hitos_fila:
            errores.append({"fila": num_fila, "codigo": codigo, "error": "Debe tener al menos un hito con fecha."})
            continue

        try:
            guardar_plan_producto(
                proy,
                version_id,
                codigo,
                horas_presupuestadas=horas,
                hitos=hitos_fila,
                observaciones=obs,
                identidad=identidad,
                motivo=motivo,
            )
            actualizados += 1
        except ErrorPlanificacion as exc:
            errores.append({"fila": num_fila, "codigo": codigo, "error": exc.mensaje})

    if errores:
        raise ErrorPlanificacion(
            f"La importación falló en {len(errores)} fila(s); no se aplicaron cambios. Primer error: fila {errores[0]['fila']} ({errores[0]['codigo']}): {errores[0]['error']}",
            codigo="errores_importacion",
        )
    return {"actualizados": actualizados, "errores": []}
