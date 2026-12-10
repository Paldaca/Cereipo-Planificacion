"""Modelos de `planificacion`: reglas de avance, versiones de línea base, horas y hitos (12.3, 12.4)."""

from __future__ import annotations

from cereipo_sso.models import ModeloDeOrganizacion
from django.db import models

PORCENTAJES_AVANCE_DEFECTO = {
    "sin_iniciar": 0,
    "en_revision": 50,
    "emitido": 80,
    "observado": 80,
    "aprobado": 100,
}

HITOS_DEFECTO = [
    {
        "codigo": "EMI-INI",
        "nombre": "Emisión inicial",
        "orden": 1,
        "peso_pct": 80,
        "es_hito_final": False,
    },
    {
        "codigo": "EMI-FIN",
        "nombre": "Emisión / Aprobación final",
        "orden": 2,
        "peso_pct": 100,
        "es_hito_final": True,
    },
]


def _default_porcentajes():
    return dict(PORCENTAJES_AVANCE_DEFECTO)


def _default_hitos():
    return [dict(item) for item in HITOS_DEFECTO]


class ReglaAvanceProyecto(ModeloDeOrganizacion):
    """Reglas configurables de avance por estado documental e hitos estándar de un proyecto (1.5 / 12.3)."""

    proyecto_codigo = models.CharField(max_length=60, db_index=True)
    porcentajes_estado = models.JSONField(default=_default_porcentajes)
    hitos_defecto = models.JSONField(default=_default_hitos)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "planificacion_regla_avance"
        constraints = [
            models.UniqueConstraint(
                fields=["organizacion_id", "proyecto_codigo"],
                name="uq_plan_regla_org_proy",
            ),
        ]
        ordering = ["proyecto_codigo"]

    def __str__(self) -> str:
        return f"Regla de avance · {self.proyecto_codigo}"


class VersionLineaBase(ModeloDeOrganizacion):
    """Versión de línea base de un proyecto (12.4). Solo `borrador` es editable; `vigente` e `historica` son inmutables."""

    class Estado(models.TextChoices):
        BORRADOR = "borrador", "Borrador"
        VIGENTE = "vigente", "Vigente"
        HISTORICA = "historica", "Histórica"

    proyecto_codigo = models.CharField(max_length=60, db_index=True)
    numero = models.PositiveIntegerField()
    nombre = models.CharField(max_length=160)
    motivo_cambio = models.TextField(blank=True, default="")
    estado = models.CharField(max_length=20, choices=Estado.choices, default=Estado.BORRADOR, db_index=True)

    creada_por_persona_id = models.CharField(max_length=64, blank=True, default="")
    creada_por_nombre = models.CharField(max_length=160, blank=True, default="")
    publicada_en = models.DateTimeField(null=True, blank=True)
    publicada_por_persona_id = models.CharField(max_length=64, blank=True, default="")
    publicada_por_nombre = models.CharField(max_length=160, blank=True, default="")

    creada_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "planificacion_version_linea_base"
        constraints = [
            models.UniqueConstraint(
                fields=["organizacion_id", "proyecto_codigo", "numero"],
                name="uq_plan_version_org_proy_num",
            ),
        ]
        indexes = [
            models.Index(fields=["organizacion_id", "proyecto_codigo", "estado"]),
        ]
        ordering = ["proyecto_codigo", "-numero"]

    @property
    def codigo(self) -> str:
        return f"LB-{self.numero:02d}"

    def __str__(self) -> str:
        return f"{self.proyecto_codigo} · {self.codigo} ({self.nombre})"


class PlanProducto(ModeloDeOrganizacion):
    """Horas presupuestadas y observaciones de un producto dentro de una versión de línea base (12.3)."""

    version = models.ForeignKey(VersionLineaBase, on_delete=models.CASCADE, related_name="productos")
    proyecto_codigo = models.CharField(max_length=60, db_index=True)
    producto_codigo = models.CharField(max_length=120, db_index=True)
    horas_presupuestadas = models.DecimalField(max_digits=9, decimal_places=2, default=0)
    observaciones = models.TextField(blank=True, default="")
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "planificacion_plan_producto"
        constraints = [
            models.UniqueConstraint(
                fields=["organizacion_id", "version", "producto_codigo"],
                name="uq_plan_prod_org_ver_codigo",
            ),
        ]
        indexes = [
            models.Index(fields=["organizacion_id", "proyecto_codigo", "producto_codigo"]),
        ]
        ordering = ["producto_codigo"]

    def __str__(self) -> str:
        return f"{self.version.codigo} · {self.producto_codigo} ({self.horas_presupuestadas} h)"


class HitoPlanificado(ModeloDeOrganizacion):
    """Fecha planificada y peso acumulado de un hito para un producto en una línea base (12.3)."""

    plan_producto = models.ForeignKey(PlanProducto, on_delete=models.CASCADE, related_name="hitos")
    codigo_hito = models.CharField(max_length=40)
    nombre = models.CharField(max_length=120)
    fecha_planificada = models.DateField()
    peso_pct = models.DecimalField(max_digits=5, decimal_places=2, default=100)
    orden = models.PositiveIntegerField(default=1)
    es_hito_final = models.BooleanField(default=False)

    class Meta:
        db_table = "planificacion_hito"
        constraints = [
            models.UniqueConstraint(
                fields=["organizacion_id", "plan_producto", "codigo_hito"],
                name="uq_plan_hito_org_prod_codigo",
            ),
        ]
        ordering = ["orden", "fecha_planificada", "id"]

    def __str__(self) -> str:
        return f"{self.plan_producto.producto_codigo} · {self.codigo_hito} ({self.fecha_planificada})"
