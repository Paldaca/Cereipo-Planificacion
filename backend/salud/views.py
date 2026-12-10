"""
`GET /salud/`: contrato de salud (contratos.md §7 del Shell) más la
verificación de Redis que pide D-31.

200 si la app, su base y Redis responden; 503 si no. Sin autenticación y sin
datos sensibles: el detalle del error va al log, nunca a la respuesta.
"""

from __future__ import annotations

import logging

from django.conf import settings
from django.core.cache import cache
from django.db import connection
from django.http import JsonResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET

log = logging.getLogger(__name__)

OK = "ok"
ERROR = "error"


def revisar_base() -> str:
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
        return OK
    except Exception:
        log.exception("Salud: la base de datos no responde")
        return ERROR


def revisar_redis() -> str:
    try:
        cache.set("salud", "1", timeout=10)
        if cache.get("salud") != "1":
            raise RuntimeError("Redis no devolvió el valor guardado")
        return OK
    except Exception:
        log.exception("Salud: Redis no responde")
        return ERROR


@never_cache
@require_GET
def salud(request):
    componentes = {"base": revisar_base(), "redis": revisar_redis()}
    sano = all(estado == OK for estado in componentes.values())
    return JsonResponse(
        {
            "estado": OK if sano else ERROR,
            "version": settings.APP_VERSION,
            "contrato": settings.CONTRATO_VERSION,
            "componentes": componentes,
        },
        status=200 if sano else 503,
    )
