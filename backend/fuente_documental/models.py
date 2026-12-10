"""Modelos de `fuente_documental`: proyección de solo lectura desde Control de Documentos y respaldo manual D-24 (12.1, 12.6)."""

from __future__ import annotations

from django.db import models
from cereipo_sso.models import ModeloDeOrganizacion


class ProductoProyectado(ModeloDeOrganizacion):
    """Copia local de un producto documental (feed) o producto cargado manualmente (D-24)."""

    class Origen(models.TextChoices):
        FEED = "feed", "Feed de Control de Documentos"
        MANUAL = "manual", "Respaldo manual (D-24)"

    class Estado(models.TextChoices):
        ACTIVO = "activo", "Activo"
        ANULADO = "anulado", "Anulado"
        REEMPLAZADO = "reemplazado", "Reemplazado"
        RETIRADO = "retirado", "Retirado"

    class EstadoDocumental(models.TextChoices):
        SIN_INICIAR = "sin_iniciar", "Sin iniciar"
        EN_REVISION = "en_revision", "En revisión interna"
        EMITIDO = "emitido", "Emitido al cliente"
        OBSERVADO = "observado", "Exige nueva revisión"
        APROBADO = "aprobado", "Aprobado (cierra ciclo)"

    proyecto_codigo = models.CharField(max_length=60, db_index=True)
    producto_externo_id = models.CharField(max_length=80, blank=True, default="", db_index=True)
    codigo = models.CharField(max_length=120)
    titulo = models.CharField(max_length=255)
    disciplina_codigo = models.CharField(max_length=40, blank=True, default="", db_index=True)
    estado = models.CharField(max_length=20, choices=Estado.choices, default=Estado.ACTIVO)
    revision_actual = models.CharField(max_length=30, blank=True, default="")
    activo = models.BooleanField(default=True)
    origen = models.CharField(max_length=16, choices=Origen.choices, default=Origen.FEED)

    # Derivados desde EmisionProyectada / DictamenProyectado o carga manual D-24
    estado_documental = models.CharField(
        max_length=24,
        choices=EstadoDocumental.choices,
        default=EstadoDocumental.SIN_INICIAR,
    )
    ultima_emision_fecha = models.DateField(null=True, blank=True)
    ultimo_transmittal = models.CharField(max_length=80, blank=True, default="")
    ultimo_dictamen_codigo = models.CharField(max_length=40, blank=True, default="")
    ultimo_dictamen_efecto = models.CharField(max_length=30, blank=True, default="")
    ultimo_dictamen_fecha = models.DateField(null=True, blank=True)
    avance_manual_pct = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)

    creado_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "fuente_documental_producto"
        constraints = [
            models.UniqueConstraint(
                fields=["organizacion_id", "proyecto_codigo", "codigo"],
                name="uq_fd_producto_org_proy_codigo",
            ),
        ]
        indexes = [
            models.Index(fields=["organizacion_id", "proyecto_codigo", "activo"]),
            models.Index(fields=["organizacion_id", "proyecto_codigo", "disciplina_codigo"]),
        ]
        ordering = ["proyecto_codigo", "disciplina_codigo", "codigo"]

    def __str__(self) -> str:
        return f"{self.proyecto_codigo} · {self.codigo}"


class EmisionProyectada(ModeloDeOrganizacion):
    """Hecho inmutable proyectado desde `documentos.emitido`."""

    emision_externa_id = models.CharField(max_length=80)
    proyecto_codigo = models.CharField(max_length=60, db_index=True)
    producto_externo_id = models.CharField(max_length=80, blank=True, default="")
    producto_codigo = models.CharField(max_length=120, db_index=True)
    disciplina_codigo = models.CharField(max_length=40, blank=True, default="")
    transmittal_codigo = models.CharField(max_length=80)
    revision = models.CharField(max_length=30)
    proposito = models.CharField(max_length=40, blank=True, default="")
    fecha_efectiva = models.DateField()
    recibido_en = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "fuente_documental_emision"
        constraints = [
            models.UniqueConstraint(
                fields=["organizacion_id", "emision_externa_id"],
                name="uq_fd_emision_org_ext",
            ),
        ]
        indexes = [
            models.Index(fields=["organizacion_id", "proyecto_codigo", "producto_codigo"]),
        ]
        ordering = ["-fecha_efectiva", "-id"]


class DictamenProyectado(ModeloDeOrganizacion):
    """Hecho proyectado desde `documentos.dictamen_registrado`."""

    class Efecto(models.TextChoices):
        CIERRA_CICLO = "cierra_ciclo", "Cierra ciclo"
        EXIGE_NUEVA_REVISION = "exige_nueva_revision", "Exige nueva revisión"
        INFORMATIVO = "informativo", "Informativo"

    dictamen_externo_id = models.CharField(max_length=80)
    proyecto_codigo = models.CharField(max_length=60, db_index=True)
    producto_externo_id = models.CharField(max_length=80, blank=True, default="")
    producto_codigo = models.CharField(max_length=120, db_index=True)
    revision = models.CharField(max_length=30)
    dictamen_codigo = models.CharField(max_length=40)
    efecto = models.CharField(max_length=30, choices=Efecto.choices)
    fecha_dictamen = models.DateField()
    es_vigente = models.BooleanField(default=True)
    recibido_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "fuente_documental_dictamen"
        constraints = [
            models.UniqueConstraint(
                fields=["organizacion_id", "dictamen_externo_id"],
                name="uq_fd_dictamen_org_ext",
            ),
        ]
        indexes = [
            models.Index(fields=["organizacion_id", "proyecto_codigo", "producto_codigo"]),
        ]
        ordering = ["-fecha_dictamen", "-id"]


class EstadoSincronizacion(ModeloDeOrganizacion):
    """Observabilidad local por organización, fuente y entidad (D-22, §9.1)."""

    fuente = models.CharField(max_length=40, default="documentos")
    entidad = models.CharField(max_length=80)
    ultimo_cursor = models.CharField(max_length=64, blank=True, default="0")
    cursor_maximo = models.CharField(max_length=64, blank=True, default="0")
    atraso_estimado = models.PositiveIntegerField(default=0)
    sincronizado_hasta = models.DateTimeField(null=True, blank=True)
    ultima_reconciliacion_en = models.DateTimeField(null=True, blank=True)
    ultima_huella_sha256 = models.CharField(max_length=64, blank=True, default="")
    ultimo_error = models.TextField(blank=True, default="")
    actualizado_en = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "fuente_documental_estado_sync"
        constraints = [
            models.UniqueConstraint(
                fields=["organizacion_id", "fuente", "entidad"],
                name="uq_fd_estado_sync_org_fuente_entidad",
            ),
        ]
        ordering = ["fuente", "entidad"]
