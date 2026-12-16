"""Cálculo de avance ponderado por horas y armado del dashboard (12.5, 12.6)."""

from __future__ import annotations

from datetime import date
from typing import Any

from fuente_documental.services import (
    determinar_modo_operacion_proyecto,
    listar_productos_proyecto,
    obtener_estado_sincronizacion,
)
from planificacion.services import obtener_linea_base_para_control, obtener_regla_avance_proyecto

from .atrasos import evaluar_metricas_producto


def construir_dashboard_proyecto(
    proyecto_codigo: str,
    *,
    fecha_corte: date | None = None,
    version_id: int | None = None,
) -> dict[str, Any]:
    proy = str(proyecto_codigo or "").strip()
    corte = fecha_corte or date.today()

    productos_fd = listar_productos_proyecto(proy, solo_activos=True)
    lb = obtener_linea_base_para_control(proy, version_id=version_id)
    regla = obtener_regla_avance_proyecto(proy)
    porcentajes_estado = dict(regla.get("porcentajes_estado") or {})
    planes_por_codigo = dict(lb.get("planes_por_codigo") or {})

    metricas = [
        evaluar_metricas_producto(
            prod,
            planes_por_codigo.get(prod["codigo"]),
            porcentajes_estado,
            corte,
        )
        for prod in productos_fd
    ]

    conteo_nivel = {
        "al_dia": 0,
        "por_vencer": 0,
        "atrasado": 0,
        "critico": 0,
        "sin_linea_base": 0,
    }
    horas_totales = 0.0
    horas_ganadas = 0.0
    horas_planificadas = 0.0
    por_disciplina_map: dict[str, dict[str, Any]] = {}

    for m in metricas:
        conteo_nivel[m["nivel"]] += 1
        disc = m["disciplina_codigo"]
        grupo = por_disciplina_map.setdefault(
            disc,
            {
                "disciplina": disc,
                "total_productos": 0,
                "tareas_totales": 0,
                "tareas_realizadas": 0,
                "con_linea_base": 0,
                "horas_presupuestadas": 0.0,
                "horas_ganadas": 0.0,
                "horas_planificadas": 0.0,
                "atrasados": 0,
                "criticos": 0,
            },
        )
        grupo["total_productos"] += 1
        grupo["tareas_totales"] += 1
        if m["porcentaje_real"] >= 100.0:
            grupo["tareas_realizadas"] += 1
        if m["tiene_linea_base"]:
            grupo["con_linea_base"] += 1
            grupo["horas_presupuestadas"] += m["horas_presupuestadas"]
            grupo["horas_ganadas"] += m["horas_ganadas"]
            grupo["horas_planificadas"] += m["horas_planificadas"]
            horas_totales += m["horas_presupuestadas"]
            horas_ganadas += m["horas_ganadas"]
            horas_planificadas += m["horas_planificadas"]
        if m["nivel"] == "atrasado":
            grupo["atrasados"] += 1
        elif m["nivel"] == "critico":
            grupo["criticos"] += 1

    por_disciplina = []
    for disc in sorted(por_disciplina_map):
        g = por_disciplina_map[disc]
        hp = g["horas_presupuestadas"]
        tt = g["tareas_totales"]
        tr = g["tareas_realizadas"]
        por_disciplina.append(
            {
                **g,
                "horas_presupuestadas": round(hp, 2),
                "horas_ganadas": round(g["horas_ganadas"], 2),
                "avance_real": round((tr / tt) * 100.0, 2) if tt > 0 else 0.0,
                "avance_planificado": round((g["horas_planificadas"] / hp) * 100.0, 2) if hp > 0 else 0.0,
            }
        )

    avance_real_ponderado = round((horas_ganadas / horas_totales) * 100.0, 2) if horas_totales > 0 else 0.0
    avance_planificado_ponderado = round((horas_planificadas / horas_totales) * 100.0, 2) if horas_totales > 0 else 0.0
    total_productos = len(metricas)
    sin_lb = conteo_nivel["sin_linea_base"]
    completitud_pct = round(((total_productos - sin_lb) / total_productos) * 100.0, 1) if total_productos > 0 else 100.0

    if conteo_nivel["critico"] > 0:
        semaforo = "rojo"
        semaforo_texto = f"{conteo_nivel['critico']} producto(s) con atraso crítico (>14 días)"
    elif conteo_nivel["atrasado"] > 0 or conteo_nivel["por_vencer"] > 0:
        semaforo = "ambar"
        semaforo_texto = (
            f"{conteo_nivel['atrasado']} atrasado(s) y {conteo_nivel['por_vencer']} por vencer"
        )
    else:
        semaforo = "verde"
        semaforo_texto = "Sin atrasos críticos ni vencimientos inmediatos"

    return {
        "proyecto_codigo": proy,
        "fecha_corte": corte.isoformat(),
        "modo_operacion": determinar_modo_operacion_proyecto(proy),
        "estado_sincronizacion": obtener_estado_sincronizacion(),
        "version_linea_base": lb.get("version"),
        "productos": metricas,
        "resumen": {
            "total_productos": total_productos,
            "avance_real_ponderado": avance_real_ponderado,
            "avance_planificado_ponderado": avance_planificado_ponderado,
            "horas_totales": round(horas_totales, 2),
            "horas_ganadas": round(horas_ganadas, 2),
            "sin_linea_base": sin_lb,
            "completitud_pct": completitud_pct,
            "conteo_nivel": conteo_nivel,
            "por_disciplina": por_disciplina,
            "semaforo": semaforo,
            "semaforo_texto": semaforo_texto,
        },
    }
