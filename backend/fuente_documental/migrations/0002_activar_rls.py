"""Activa RLS de PostgreSQL en todas las tablas de `fuente_documental` (D-27)."""

from django.db import migrations
from cereipo_sso.operaciones import ActivarRLS


class Migration(migrations.Migration):
    dependencies = [("fuente_documental", "0001_initial")]

    operations = [
        ActivarRLS("ProductoProyectado"),
        ActivarRLS("EmisionProyectada"),
        ActivarRLS("DictamenProyectado"),
        ActivarRLS("EstadoSincronizacion"),
    ]
