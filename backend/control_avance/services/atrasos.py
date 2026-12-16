"""Cálculo de atrasos, severidad y porcentaje real/planificado por producto (12.5)."""

from __future__ import annotations

from datetime import date
from typing import Any

ETIQUETAS_ESTADO_DOCUMENTAL = {
    "sin_iniciar": "Sin iniciar",
    "en_revision": "En revisión interna",
    "emitido": "Emitido al cliente",
    "observado": "Con observaciones",
    "aprobado": "Emitido IFC",
}


def parsear_fecha(valor: str | None) -> date | None:
    if not valor:
        return None
    try:
        return date.fromisoformat(str(valor).strip()[:10])
    except ValueError:
        return None


def calcular_porcentaje_real(
    producto: dict[str, Any],
    porcentajes_estado: dict[str, Any],
) -> float:
    origen = str(producto.get("origen") or "feed")
    manual_pct = producto.get("avance_manual_pct")
    if origen == "manual" and manual_pct is not None:
        return round(max(0.0, min(100.0, float(manual_pct))), 2)

    estado_doc = str(producto.get("estado_documental") or "sin_iniciar")
    mapa_estados = {
        "sin_iniciar": "sin_iniciar",
        "en_revision": "en_revision",
        "emitido": "emitido",
        "observado": "observado",
        "aprobado": "aprobado",
    }
    clave = mapa_estados.get(estado_doc, "sin_iniciar")
    valor = porcentajes_estado.get(clave, 0)
    return round(max(0.0, min(100.0, float(valor or 0))), 2)


def evaluar_metricas_producto(
    producto: dict[str, Any],
    plan: dict[str, Any] | None,
    porcentajes_estado: dict[str, Any],
    fecha_corte: date,
) -> dict[str, Any]:
    porcentaje_real = calcular_porcentaje_real(producto, porcentajes_estado)
    estado_doc = str(producto.get("estado_documental") or "sin_iniciar")
    estado_label = ETIQUETAS_ESTADO_DOCUMENTAL.get(estado_doc, estado_doc)

    hitos = list((plan or {}).get("hitos") or [])
    horas = float((plan or {}).get("horas_presupuestadas") or 0.0)
    tiene_linea_base = plan is not None and horas > 0 and len(hitos) > 0

    if not tiene_linea_base:
        return {
            "id": str(producto.get("id") or producto.get("codigo")),
            "codigo": str(producto.get("codigo") or ""),
            "titulo": str(producto.get("titulo") or ""),
            "disciplina_codigo": str(producto.get("disciplina_codigo") or "GEN").upper() or "GEN",
            "revision_actual": str(producto.get("revision_actual") or ""),
            "estado_documental": estado_doc,
            "estado_documental_label": estado_label,
            "origen": str(producto.get("origen") or "feed"),
            "ultima_emision_fecha": producto.get("ultima_emision_fecha"),
            "tiene_linea_base": False,
            "horas_presupuestadas": 0.0,
            "horas_ganadas": 0.0,
            "horas_planificadas": 0.0,
            "porcentaje_real": porcentaje_real,
            "porcentaje_planificado": 0.0,
            "proximo_hito_label": "Sin línea base",
            "proximo_hito_fecha": None,
            "dias_atraso": 0,
            "nivel": "sin_linea_base",
        }

    hitos_ordenados = sorted(hitos, key=lambda h: str(h.get("fecha_planificada") or "9999-12-31"))
    porcentaje_planificado = 0.0
    for h in hitos_ordenados:
        f_hito = parsear_fecha(h.get("fecha_planificada"))
        if f_hito and f_hito <= fecha_corte:
            porcentaje_planificado = max(porcentaje_planificado, float(h.get("porcentaje_objetivo") or 0))

    hito_pendiente = next(
        (h for h in hitos_ordenados if porcentaje_real < float(h.get("porcentaje_objetivo") or 0)),
        None,
    )

    if hito_pendiente is None:
        ultimo_hito = hitos_ordenados[-1]
        proximo_label = f"{ultimo_hito.get('codigo_hito', '')} · Completado".strip(" ·")
        proximo_fecha = ultimo_hito.get("fecha_planificada")
        dias_atraso = 0
        nivel = "al_dia"
    else:
        proximo_label = f"{hito_pendiente.get('codigo_hito', '')} · {hito_pendiente.get('etiqueta', '')}".strip(" ·")
        proximo_fecha = hito_pendiente.get("fecha_planificada")
        f_pendiente = parsear_fecha(proximo_fecha)
        if f_pendiente is None:
            dias_atraso = 0
            nivel = "al_dia"
        else:
            diff = (fecha_corte - f_pendiente).days
            if diff > 14:
                dias_atraso = diff
                nivel = "critico"
            elif diff >= 1:
                dias_atraso = diff
                nivel = "atrasado"
            elif diff >= -7:
                dias_atraso = 0
                nivel = "por_vencer"
            else:
                dias_atraso = 0
                nivel = "al_dia"

    horas_ganadas = round((horas * porcentaje_real) / 100.0, 2)
    horas_planificadas = round((horas * porcentaje_planificado) / 100.0, 2)

    return {
        "id": str(producto.get("id") or producto.get("codigo")),
        "codigo": str(producto.get("codigo") or ""),
        "titulo": str(producto.get("titulo") or ""),
        "disciplina_codigo": str(producto.get("disciplina_codigo") or "GEN").upper() or "GEN",
        "revision_actual": str(producto.get("revision_actual") or ""),
        "estado_documental": estado_doc,
        "estado_documental_label": estado_label,
        "origen": str(producto.get("origen") or "feed"),
        "ultima_emision_fecha": producto.get("ultima_emision_fecha"),
        "tiene_linea_base": True,
        "horas_presupuestadas": round(horas, 2),
        "horas_ganadas": horas_ganadas,
        "horas_planificadas": horas_planificadas,
        "porcentaje_real": porcentaje_real,
        "porcentaje_planificado": round(porcentaje_planificado, 2),
        "proximo_hito_label": proximo_label,
        "proximo_hito_fecha": proximo_fecha,
        "dias_atraso": dias_atraso,
        "nivel": nivel,
    }
