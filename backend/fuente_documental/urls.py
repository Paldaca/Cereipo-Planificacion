from django.urls import path

from . import views

urlpatterns = [
    path("fuente-documental/estado/", views.estado_sincronizacion, name="fd_estado"),
    path("fuente-documental/sincronizar/", views.sincronizar_ahora, name="fd_sincronizar"),
    path("fuente-documental/reconciliar/", views.reconciliar_ahora, name="fd_reconciliar"),
    path("proyectos/<str:proyecto>/fuente-documental/productos/", views.productos_proyecto, name="fd_productos"),
    path(
        "proyectos/<str:proyecto>/fuente-documental/productos/<str:codigo>/avance-manual/",
        views.avance_manual_producto,
        name="fd_avance_manual",
    ),
]
