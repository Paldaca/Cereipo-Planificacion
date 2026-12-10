"""Comando idempotente para sincronizar o reconciliar el feed de Control de Documentos (12.1)."""

from __future__ import annotations

from django.core.management.base import BaseCommand, CommandError

from fuente_documental.services import (
    feed_documentos_configurado,
    reconciliar_documentos,
    sincronizar_documentos,
)


class Command(BaseCommand):
    help = "Sincroniza (o reconcilia con --reconciliar) el feed de Control de Documentos para una organización."

    def add_arguments(self, parser):
        parser.add_argument("--organizacion", required=True, help="UUID o identificador de la organización.")
        parser.add_argument("--reconciliar", action="store_true", help="Ejecuta reconciliación completa por instantánea SHA-256.")

    def handle(self, *args, **options):
        if not feed_documentos_configurado():
            raise CommandError("Feed de Control de Documentos no configurado (CEREIPO_DOCUMENTOS_API_URL / CEREIPO_DOCUMENTOS_FEED_SECRETO).")
        org_id = options["organizacion"]
        if options["reconciliar"]:
            res = reconciliar_documentos(org_id)
            self.stdout.write(self.style.SUCCESS(f"Reconciliación completada para {org_id}: {res['entidades']}"))
        else:
            res = sincronizar_documentos(org_id)
            self.stdout.write(self.style.SUCCESS(f"Sincronización completada para {org_id}: {res['entidades']}"))
