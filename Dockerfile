# syntax=docker/dockerfile:1
# Imagen de la app (tarea 0.6, D-20, D-36). La construye GitHub Actions y la
# publica en GitHub Container Registry; Coolify solo la descarga.
#
# Una sola imagen: Django sirve la API, /salud/ y la SPA compilada.
# Migraciones: NO se corren al arrancar (2.9). En Coolify van como comando
# previo al despliegue: python manage.py migrate --noinput

# ---------------------------------------------------------------- frontend
FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json frontend/.npmrc ./
RUN --mount=type=secret,id=kit_token \
    npm ci --no-audit --no-fund --//npm.pkg.github.com/:_authToken="$(cat /run/secrets/kit_token)"
COPY frontend/ ./
RUN npm run build

# ----------------------------------------------------------------- backend
FROM python:3.12-slim AS app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app
RUN useradd --system --uid 10001 --home-dir /app --shell /usr/sbin/nologin cereipo

COPY requirements.txt ./
# El kit cereipo-sso se instala desde su repositorio privado (git+https):
# git solo existe durante este paso y el token llega como build secret
# (`--secret id=kit_token`), así que no queda en ninguna capa de la imagen.
RUN --mount=type=secret,id=kit_token \
    apt-get update && apt-get install -y --no-install-recommends git \
 && TOKEN="$(cat /run/secrets/kit_token 2>/dev/null || true)" \
 && if [ -n "$TOKEN" ]; then git config --global url."https://x-access-token:${TOKEN}@github.com/Paldaca/Cereipo-Kit".insteadOf "https://github.com/Paldaca/Cereipo-Kit"; fi \
 && pip install -r requirements.txt \
 && rm -f /root/.gitconfig \
 && apt-get purge -y git && apt-get autoremove -y && rm -rf /var/lib/apt/lists/*

COPY backend/ ./
COPY --from=web /web/dist ./spa

# collectstatic no se conecta a la base ni a Redis.
RUN DJANGO_DEBUG=false DJANGO_SECRET_KEY=solo-para-collectstatic \
    python manage.py collectstatic --noinput \
 && mkdir -p /app/archivos \
 && chown -R cereipo:cereipo /app/archivos

ARG APP_VERSION=dev
ENV APP_VERSION=${APP_VERSION} \
    RUNNING_IN_DOCKER=1 \
    CEREIPO_ARCHIVOS_DIR=/app/archivos \
    PORT=8054 \
    GUNICORN_WORKERS=2 \
    GUNICORN_THREADS=4

USER cereipo
EXPOSE 8054

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["python", "healthcheck.py"]

# exec: gunicorn recibe el SIGTERM de Docker y termina las peticiones en
# curso antes de salir (apagado ordenado, D-31).
CMD ["sh", "-c", "exec gunicorn config.wsgi:application --bind 0.0.0.0:${PORT} --workers ${GUNICORN_WORKERS:-2} --worker-class gthread --threads ${GUNICORN_THREADS:-4} --access-logfile - --graceful-timeout 30 --timeout 60"]
