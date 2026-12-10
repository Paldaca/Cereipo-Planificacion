"""Activa RLS de PostgreSQL en todas las tablas de `planificacion` (D-27)."""

from cereipo_sso.operaciones import ActivarRLS
from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [("planificacion", "0001_initial")]

    operations = [
        ActivarRLS("ReglaAvanceProyecto"),
        ActivarRLS("VersionLineaBase"),
        ActivarRLS("PlanProducto"),
        ActivarRLS("HitoPlanificado"),
    ]
