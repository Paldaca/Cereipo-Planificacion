"""
Chequeo de salud del contenedor (HEALTHCHECK del Dockerfile).

Llama a /salud/ dentro del contenedor con el primer host permitido: con otro
nombre (127.0.0.1) Django respondería 400 y el contenedor parecería caído.
Sale con 0 solo si /salud/ responde 200 (base y Redis bien).
"""

import os
import sys
import urllib.error
import urllib.request

hosts = [h.strip() for h in os.getenv("DJANGO_ALLOWED_HOSTS", "").split(",") if h.strip()]
host = (hosts[0] if hosts else "localhost").lstrip(".")
peticion = urllib.request.Request(
    f"http://127.0.0.1:{os.getenv('PORT', '8054')}/salud/",
    headers={"Host": host, "X-Forwarded-Proto": "https"},
)
try:
    with urllib.request.urlopen(peticion, timeout=4) as respuesta:
        sys.exit(0 if respuesta.status == 200 else 1)
except (urllib.error.URLError, OSError):
    sys.exit(1)
