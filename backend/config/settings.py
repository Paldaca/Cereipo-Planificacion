"""
Configuración de la app plantilla de Cereipo.

Todo llega por variables de entorno (D-31). Al crear una app desde la
plantilla se cambian solo `APP_CODIGO` (en `db.py`) y `REDIS_DB_LOCAL`;
lo demás se deriva de ellos. Variables: `backend/.env.example`.

Identidad y embebido: kit `cereipo-sso` (tareas 2.5 y 4.4), apagado mientras
`CEREIPO_SSO_ACTIVO` no sea `true`. Logs con el id de cada petición
(`config/peticion.py`, 2.9) y manifiesto en `config/manifiesto.py`.
"""

from __future__ import annotations

from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

from .db import APP_CODIGO, get_databases
from .entorno import bool_env, csv_env, int_env, obligatoria

BASE_DIR = Path(__file__).resolve().parent.parent

# Solo en local: backend/.env (no versionado). Nunca pisa variables ya
# definidas, así que en el contenedor no tiene efecto.
_ENV_LOCAL = BASE_DIR / ".env"
if _ENV_LOCAL.exists():
    from dotenv import load_dotenv

    load_dotenv(_ENV_LOCAL, override=False)

import os  # noqa: E402  (después de cargar el .env local)

# ------------------------------------------------------------------ App
# Base de Redis de esta app en el entorno local (infra/local/apps.json del Shell).
REDIS_DB_LOCAL = 4
APP_VERSION = os.getenv("APP_VERSION", "0.1.0")
CONTRATO_VERSION = 1

# ------------------------------------------------------------- Seguridad
DEBUG = bool_env("DJANGO_DEBUG", False)

SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", "").strip()
if not SECRET_KEY:
    if not DEBUG:
        raise ImproperlyConfigured("Falta DJANGO_SECRET_KEY (obligatoria con DJANGO_DEBUG=false).")
    SECRET_KEY = f"solo-local-{APP_CODIGO}-no-usar-en-servidor"

ALLOWED_HOSTS = csv_env("DJANGO_ALLOWED_HOSTS", "localhost" if DEBUG else "")
CSRF_TRUSTED_ORIGINS = csv_env("DJANGO_CSRF_TRUSTED_ORIGINS")

# Cookies propias de la app, con nombre distinto al del Shell y SIN dominio
# (D-03, guía de integración paso 4). Definidas antes de la primera migración.
SESSION_COOKIE_NAME = f"cereipo_{APP_CODIGO}_sesion"
SESSION_COOKIE_DOMAIN = None
CSRF_COOKIE_NAME = f"cereipo_{APP_CODIGO}_csrf"
SESSION_COOKIE_SECURE = bool_env("DJANGO_COOKIES_SEGURAS", not DEBUG)
CSRF_COOKIE_SECURE = SESSION_COOKIE_SECURE
SESSION_COOKIE_SAMESITE = "Lax"

if not DEBUG:
    # Detrás de Traefik: el proxy termina HTTPS.
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_CONTENT_TYPE_NOSNIFF = True

# HSTS (adelanto de la 13.1). Apagado por defecto: se activa desde Coolify y
# se sube de a poco, 3600 (1 h) → 86400 (1 día) → 31536000 (1 año). Con un
# valor largo, un subdominio sin HTTPS queda inaccesible hasta que venza
# (docs/servidor.md §6 del Shell). Django solo lo envía en peticiones HTTPS.
SECURE_HSTS_SECONDS = int_env("DJANGO_HSTS_SEGUNDOS", 0)
SECURE_HSTS_INCLUDE_SUBDOMAINS = bool_env("DJANGO_HSTS_SUBDOMINIOS", False)
SECURE_HSTS_PRELOAD = False

SILENCED_SYSTEM_CHECKS = [
    # SECURE_SSL_REDIRECT queda apagado a propósito: Traefik ya redirige de
    # HTTP a HTTPS, y el healthcheck del contenedor y el de Coolify consultan
    # http://127.0.0.1:<PORT>/salud/ sin HTTPS; con la redirección de Django
    # recibirían un 301 y darían la app por caída.
    "security.W008",
    # Sin «preload»: la lista de precarga de los navegadores se pide para el
    # dominio raíz y no se deshace en meses; no se decide desde una app.
    "security.W021",
    # Sin XFrameOptionsMiddleware a propósito: la app vive en un iframe del
    # Shell; quién puede enmarcarla lo decide la CSP del kit (frame-ancestors).
    "security.W002",
]

# ------------------------------------------------------------ Aplicación
INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    # Kit de integración (D-12): identidad del Shell, cuenta espejo y permisos.
    "cereipo_sso",
    "salud",
    "identidad",
    # Panel de administración (D-42): ámbitos propios, aislados por organización (D-27).
    "administracion",
    # Módulos de dominio de Planificación (D-19, cada uno con su paquete services/).
    "fuente_documental",
    "planificacion",
    "control_avance",
]

# Sin XFrameOptionsMiddleware a propósito: la app se ve dentro del Shell
# (iframe). El framing lo controlará la CSP `frame-ancestors` del middleware de
# embebido del kit (F2); no reponer X-Frame-Options.
MIDDLEWARE = [
    # El primero: el id de petición acompaña a todo lo que se registre (2.9).
    "config.peticion.IdPeticionMiddleware",
    "django.middleware.security.SecurityMiddleware",
    # CSP `frame-ancestors`, detección de iframe e inyección de <meta> en runtime (4.4).
    "cereipo_sso.embebido.EmbebidoMiddleware",
    # Sirve los estáticos y la SPA compilada sin un servidor web aparte (D-36).
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    # Después de la autenticación: deja request.cereipo (contratos §1).
    "cereipo_sso.middleware.IdentidadMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

REST_FRAMEWORK = {
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"]
    + (["rest_framework.renderers.BrowsableAPIRenderer"] if DEBUG else []),
}

# ----------------------------------------- Integración con el Shell (kit)
# Contratos §1.6 del Shell. Apagado por defecto: se despliega «a oscuras» y se
# enciende cuando el Shell tiene la app registrada y su credencial.
CEREIPO_SSO_ACTIVO = bool_env("CEREIPO_SSO_ACTIVO", False)
CEREIPO_SHELL_URL = os.getenv("CEREIPO_SHELL_URL", "http://localhost:5190" if DEBUG else "").strip()
CEREIPO_SHELL_API_URL = os.getenv("CEREIPO_SHELL_API_URL", "http://localhost:8100" if DEBUG else "").strip()
CEREIPO_APP_CODIGO = os.getenv("CEREIPO_APP_CODIGO", APP_CODIGO).strip()
CEREIPO_APP_SECRETO = os.getenv("CEREIPO_APP_SECRETO", "").strip()

# ------------------------------------------------- Base de datos y Redis
DATABASES = get_databases()
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Sin estado en el proceso (D-31): caché y sesión en Redis, por URL.
if bool_env("RUNNING_IN_DOCKER") and not os.getenv("REDIS_URL", "").strip():
    obligatoria("REDIS_URL")
REDIS_URL = os.getenv("REDIS_URL", "").strip() or f"redis://127.0.0.1:6391/{REDIS_DB_LOCAL}"

CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.redis.RedisCache",
        "LOCATION": REDIS_URL,
        "KEY_PREFIX": APP_CODIGO,
        "TIMEOUT": 300,
        "OPTIONS": {
            "socket_connect_timeout": int_env("REDIS_CONNECT_TIMEOUT", 2),
            "socket_timeout": int_env("REDIS_TIMEOUT", 2),
        },
    }
}
SESSION_ENGINE = "django.contrib.sessions.backends.cache"

# ------------------------------------------------------- Idioma y fechas
LANGUAGE_CODE = "es"
TIME_ZONE = "America/Caracas"
USE_I18N = True
USE_TZ = True

# --------------------------------------------------------------- Estáticos
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

# SPA compilada (frontend/dist). En la imagen se copia a backend/spa; Django
# la sirve (D-36): WhiteNoise entrega /assets/* y config.spa el index.html.
# En local la SPA la sirve Vite (5199) y esta carpeta no existe.
SPA_DIR = Path(os.getenv("CEREIPO_SPA_DIR", "") or BASE_DIR / "spa")
WHITENOISE_ROOT = SPA_DIR if SPA_DIR.exists() else None


def _es_inmutable(ruta: str, url: str) -> bool:
    """Vite pone un hash en el nombre de /assets/*: se cachean por un año."""
    return url.startswith("/assets/")


WHITENOISE_IMMUTABLE_FILE_TEST = _es_inmutable

# Archivos de la app (D-34): en la v1, un volumen del servidor. Todo acceso
# va por default_storage; pasar a R2 (12.7) es cambiar el backend aquí.
_ARCHIVOS = Path(os.getenv("CEREIPO_ARCHIVOS_DIR", "") or "archivos")
ARCHIVOS_DIR = _ARCHIVOS if _ARCHIVOS.is_absolute() else BASE_DIR / _ARCHIVOS

STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
        # Sin base_url: los archivos nunca se sirven por una URL pública;
        # se entregan con enlaces firmados que vencen.
        "OPTIONS": {"location": ARCHIVOS_DIR, "base_url": None},
    },
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedStaticFilesStorage"},
}

# ------------------------------------------------------------------ Logs
# A la salida estándar: Coolify y Docker los recogen (D-31).
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    # [id] de la petición en cada línea (config/peticion.py, tarea 2.9).
    "filters": {"peticion": {"()": "config.peticion.FiltroIdPeticion"}},
    "formatters": {
        "simple": {"format": "{asctime} {levelname} {name} [{peticion}] {message}", "style": "{"},
    },
    "handlers": {
        "consola": {"class": "logging.StreamHandler", "formatter": "simple", "filters": ["peticion"]},
    },
    "root": {"handlers": ["consola"], "level": os.getenv("LOG_LEVEL", "INFO")},
}
