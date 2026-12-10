from django.urls import path

from . import views

urlpatterns = [
    path("proyectos/<str:proyecto>/programacion/reglas/", views.reglas_proyecto, name="prog_reglas"),
    path("proyectos/<str:proyecto>/programacion/versiones/", views.versiones_proyecto, name="prog_versiones"),
    path(
        "proyectos/<str:proyecto>/programacion/versiones/comparar/",
        views.comparar_versiones_proyecto,
        name="prog_versiones_comparar",
    ),
    path(
        "proyectos/<str:proyecto>/programacion/versiones/<int:version_id>/publicar/",
        views.publicar_version_proyecto,
        name="prog_version_publicar",
    ),
    path("proyectos/<str:proyecto>/programacion/productos/", views.productos_linea_base, name="prog_productos"),
    path(
        "proyectos/<str:proyecto>/programacion/versiones/<int:version_id>/productos/",
        views.guardar_productos_version,
        name="prog_guardar_productos",
    ),
    path(
        "proyectos/<str:proyecto>/programacion/versiones/<int:version_id>/plantilla-excel/",
        views.descargar_plantilla_excel,
        name="prog_plantilla_excel",
    ),
    path(
        "proyectos/<str:proyecto>/programacion/versiones/<int:version_id>/importar-excel/",
        views.subir_excel_linea_base,
        name="prog_importar_excel",
    ),
    path("proyectos/<str:proyecto>/programacion/historial/", views.historial_programacion, name="prog_historial"),
]
