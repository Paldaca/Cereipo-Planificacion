"""Manifiesto de Planificación (contratos §4 del Shell): `GET /.well-known/cereipo-app.json`.

El Shell lo lee al registrar la app (`/plataforma/catalogo` o
`manage.py registrar_app <url>`) y cada vez que el personal lo «relee»: de aquí
salen el nombre, el menú, los permisos, los roles sugeridos y el contrato de
integración (`consume` con respaldo manual D-24).

Debe coincidir con `frontend/src/administracion/configuracion.ts`
(`config/test_manifiesto.py` lo comprueba).
"""

from __future__ import annotations

from django.conf import settings
from django.http import JsonResponse
from django.views.decorators.http import require_GET

from .db import APP_CODIGO

CODIGO = APP_CODIGO
REQUIERE_PROYECTO = True
# En la v1 mínima (F12) Planificación no reparte acceso por ámbitos internos
# (tableros llegan con la migración Kanban en 12.2).
RECURSO_AMBITO: str | None = None

GESTIONAR = f"{CODIGO}:administracion:gestionar"
RUTA_PANEL = "/proyectos/{proyecto}/administracion/" if REQUIERE_PROYECTO else "/administracion/"


def manifiesto() -> dict:
    permisos = [
        {"slug": f"{CODIGO}:inicio:ver", "descripcion": "Acceder a la aplicación de Planificación"},
        {"slug": f"{CODIGO}:dashboard:ver", "descripcion": "Consultar el dashboard de avance, atrasos y completitud"},
        {"slug": f"{CODIGO}:cortes:generar", "descripcion": "Registrar cortes de avance verificados (§9.1)"},
        {"slug": f"{CODIGO}:programacion:ver", "descripcion": "Consultar líneas base, horas y fechas por hito"},
        {"slug": f"{CODIGO}:programacion:editar", "descripcion": "Cargar horas presupuestadas y fechas planificadas por hito"},
        {"slug": f"{CODIGO}:programacion:versionar", "descripcion": "Crear, clonar y publicar versiones de línea base"},
        {"slug": f"{CODIGO}:fuente-documental:ver", "descripcion": "Ver estado de sincronización y productos proyectados"},
        {"slug": f"{CODIGO}:fuente-documental:gestionar", "descripcion": "Sincronizar/reconciliar el feed documental y operar el respaldo manual (D-24)"},
        {"slug": GESTIONAR, "descripcion": "Usar el panel de administración de Planificación (D-42)"},
    ]
    if RECURSO_AMBITO:
        permisos.append(
            {
                "slug": f"{CODIGO}:{RECURSO_AMBITO}:ver-todos",
                "descripcion": f"Ver todos los {RECURSO_AMBITO}, no solo los asignados",
            }
        )
    todos = [p["slug"] for p in permisos]
    permisos_planificador = [
        f"{CODIGO}:inicio:ver",
        f"{CODIGO}:dashboard:ver",
        f"{CODIGO}:cortes:generar",
        f"{CODIGO}:programacion:ver",
        f"{CODIGO}:programacion:editar",
        f"{CODIGO}:programacion:versionar",
        f"{CODIGO}:fuente-documental:ver",
        f"{CODIGO}:fuente-documental:gestionar",
    ]
    permisos_gerente = [
        f"{CODIGO}:inicio:ver",
        f"{CODIGO}:dashboard:ver",
        f"{CODIGO}:programacion:ver",
        f"{CODIGO}:fuente-documental:ver",
    ]
    return {
        "contrato": settings.CONTRATO_VERSION,
        "codigo": CODIGO,
        "nombre": "Planificación",
        "descripcion": "Línea base por producto, horas, hitos y dashboard de avance ponderado integrado con Control de Documentos.",
        "version": settings.APP_VERSION,
        "icono": "calendar-range",
        "color": "#0D9488",
        "grupo": "procesos-medulares",
        "ruta_inicio": "/",
        "requiere_proyecto": REQUIERE_PROYECTO,
        "capacidades": ["navegar", "contexto", "visibilidad"],
        "menu": [
            {
                "id": "dashboard",
                "etiqueta": "Dashboard",
                "ruta": "/proyectos/{proyecto}/dashboard",
                "icono": "bar-chart-3",
                "permiso": f"{CODIGO}:dashboard:ver",
            },
            {
                "id": "programacion",
                "etiqueta": "Línea base",
                "ruta": "/proyectos/{proyecto}/programacion",
                "icono": "sliders-horizontal",
                "permiso": f"{CODIGO}:programacion:ver",
            },
            {
                "id": "fuente-documental",
                "etiqueta": "Fuente documental",
                "ruta": "/proyectos/{proyecto}/fuente-documental",
                "icono": "refresh-cw",
                "permiso": f"{CODIGO}:fuente-documental:ver",
            },
            {
                "id": "administracion",
                "etiqueta": "Administración",
                "ruta": RUTA_PANEL,
                "icono": "settings",
                "permiso": GESTIONAR,
            },
        ],
        "permisos": permisos,
        "roles_sugeridos": [
            {"slug": "administrador", "nombre": "Administrador de Planificación", "permisos": todos},
            {"slug": "planificador", "nombre": "Planificador", "permisos": permisos_planificador},
            {"slug": "gerente-proyecto", "nombre": "Gerente de proyecto", "permisos": permisos_gerente},
        ],
        "avisos": [],
        "maestros_propios": [],
        "publica": [],
        "consume": [
            {"dato": "shell.proyectos", "tipo": "enriquece", "respaldo": "manual"},
            {"dato": "shell.disciplinas", "tipo": "enriquece", "respaldo": "manual"},
            {"dato": "shell.personas", "tipo": "enriquece", "respaldo": "manual"},
            {"dato": "shell.calendario", "tipo": "enriquece", "respaldo": "manual"},
            {"dato": "documentos.producto", "tipo": "enriquece", "respaldo": "manual"},
            {"dato": "documentos.emitido", "tipo": "enriquece", "respaldo": "manual"},
            {"dato": "documentos.dictamen_registrado", "tipo": "enriquece", "respaldo": "manual"},
        ],
        "salud": "/salud/",
    }


@require_GET
def vista(request):
    respuesta = JsonResponse(manifiesto(), json_dumps_params={"ensure_ascii": False})
    respuesta["Cache-Control"] = "no-cache"
    return respuesta
