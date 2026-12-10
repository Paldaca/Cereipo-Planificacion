"""Reemplaza la política de RLS por la de cereipo-sso 0.2.1: con la
organización vacía no se ve ni se escribe ninguna fila (antes se podían
leer y escribir filas con organizacion_id vacío)."""

from django.db import migrations

from cereipo_sso.operaciones import ActivarRLS


class Migration(migrations.Migration):
    dependencies = [("administracion", "0001_inicial")]

    operations = [
        ActivarRLS("AmbitoPropio"),
        ActivarRLS("AsignacionAmbito"),
    ]
