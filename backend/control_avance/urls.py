from django.urls import path

from . import views

urlpatterns = [
    path("proyectos/<str:proyecto>/control-avance/dashboard/", views.dashboard_proyecto, name="ca_dashboard"),
]
