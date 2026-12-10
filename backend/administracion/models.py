"""Ámbitos propios de la app y a quién se asignan (D-42, tarea 2.3c).

Son la primera tabla de negocio de la plantilla y el ejemplo de cómo se aísla
cada dato por organización (D-27): heredan `ModeloDeOrganizacion` (filtro del
kit) y su migración activa RLS (`ActivarRLS`). Cada app renombra o quita el
ámbito genérico «grupo» (`frontend/src/administracion/configuracion.ts`).
"""

from django.db import models

from cereipo_sso.aislamiento import ModeloDeOrganizacion


class AmbitoPropio(ModeloDeOrganizacion):
    proyecto = models.CharField("proyecto", max_length=40, blank=True, help_text="Código del proyecto en el Shell; vacío en apps sin proyecto.")
    codigo = models.CharField("código", max_length=40)
    nombre = models.CharField("nombre", max_length=120)
    activo = models.BooleanField("activo", default=True)

    class Meta(ModeloDeOrganizacion.Meta):
        verbose_name = "ámbito propio"
        verbose_name_plural = "ámbitos propios"
        ordering = ["proyecto", "codigo"]
        constraints = [
            models.UniqueConstraint(fields=["organizacion_id", "proyecto", "codigo"], name="ambito_unico_por_proyecto"),
        ]

    def __str__(self):
        return f"{self.proyecto} · {self.nombre}" if self.proyecto else self.nombre


class AsignacionAmbito(ModeloDeOrganizacion):
    ambito = models.ForeignKey(AmbitoPropio, on_delete=models.CASCADE, related_name="asignaciones")
    #: persona_id del Shell (D-25), nunca la cuenta.
    persona_id = models.CharField("persona", max_length=64)

    class Meta(ModeloDeOrganizacion.Meta):
        verbose_name = "asignación de ámbito"
        verbose_name_plural = "asignaciones de ámbito"
        constraints = [
            models.UniqueConstraint(fields=["ambito", "persona_id"], name="asignacion_unica_por_ambito"),
        ]
