"""Excepciones y helpers compartidos internos de `planificacion.services`."""

from __future__ import annotations

from typing import Any


class ErrorPlanificacion(Exception):
    def __init__(self, mensaje: str, *, codigo: str = "validacion", status: int = 400):
        super().__init__(mensaje)
        self.mensaje = mensaje
        self.codigo = codigo
        self.status = status


def extraer_actor(identidad: Any) -> tuple[str, str]:
    if identidad is None:
        return "", "Sistema"
    if isinstance(identidad, dict):
        pid = str(identidad.get("persona_id") or "").strip()
        nom = str(identidad.get("nombre") or "").strip() or "Sistema"
        return pid[:64], nom[:160]
    pid = str(getattr(identidad, "persona_id", "") or "").strip()
    nom = str(getattr(identidad, "nombre", "") or "").strip() or "Sistema"
    return pid[:64], nom[:160]
