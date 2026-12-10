"""Prueba de aislamiento entre organizaciones (tarea 2.7, D-27). **Obligatoria
en toda app nacida de la plantilla:** cada app la extiende a sus tablas de
negocio. Corre contra PostgreSQL con un rol que no se salta RLS (en el CI, el
rol `app`; ver .github/workflows/ci.yml).

Cubre: cada organización ve lo suyo por HTTP, la misma cuenta en dos
organizaciones (D-30), SQL crudo frenado por RLS, sin organización no hay
filas, y la base no deja escribir en otra.
"""

from django.core.cache import cache
from django.db import IntegrityError, ProgrammingError, connection, transaction
from django.test import TestCase, override_settings

from cereipo_sso.organizacion import TODAS, con_organizacion
from cereipo_sso.pruebas import payload_de_ejemplo, shell_simulado

from .models import AmbitoPropio

MEMORIA = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
COOKIE_SHELL = "cereipo_shell_sesion"
PROYECTOS = [{"codigo": "P-014", "nombre": "Planta Norte", "rol": "consulta", "disciplinas": "*"}]


def payload_de(organizacion: str):
    return payload_de_ejemplo(
        organizacion={"id": organizacion, "codigo": f"org-{organizacion}", "nombre": f"Org {organizacion}", "zona_horaria": "UTC"},
        proyectos=PROYECTOS,
    )


def sembrar():
    with con_organizacion("100"):
        AmbitoPropio.objects.create(proyecto="P-014", codigo="OBRA", nombre="Grupo de obra")
        AmbitoPropio.objects.create(proyecto="P-014", codigo="CONF", nombre="Grupo confidencial")
    with con_organizacion("200"):
        AmbitoPropio.objects.create(proyecto="P-014", codigo="AJENO", nombre="De otra organización")


@override_settings(CEREIPO_SSO_ACTIVO=True, CACHES=MEMORIA)
class AislamientoHttpTests(TestCase):
    def setUp(self):
        cache.clear()
        sembrar()

    def codigos(self):
        r = self.client.get("/api/administracion/ambitos/?proyecto=P-014")
        self.assertEqual(r.status_code, 200)
        return sorted(a["codigo"] for a in r.json()["ambitos"])

    def test_cada_organizacion_ve_lo_suyo(self):
        with shell_simulado(payload_de("100")):
            self.client.cookies[COOKIE_SHELL] = "sesion-100"
            self.assertEqual(self.codigos(), ["CONF", "OBRA"])

    def test_la_misma_cuenta_en_dos_organizaciones(self):
        with shell_simulado(payload_de("100")):
            self.client.cookies[COOKIE_SHELL] = "sesion-100"
            self.assertEqual(self.codigos(), ["CONF", "OBRA"])
        with shell_simulado(payload_de("200")):
            # El Shell rota la cookie al cambiar de organización.
            self.client.cookies[COOKIE_SHELL] = "sesion-200"
            self.assertEqual(self.codigos(), ["AJENO"])

    def test_proyecto_ajeno_es_403(self):
        with shell_simulado(payload_de("100")):
            self.client.cookies[COOKIE_SHELL] = "sesion-100"
            self.assertEqual(self.client.get("/api/administracion/ambitos/?proyecto=P-999").status_code, 403)

    def test_sin_identidad_401(self):
        self.assertEqual(self.client.get("/api/administracion/ambitos/").status_code, 401)


class AislamientoBaseTests(TestCase):
    """Segundo candado: aunque el código se salte el filtro, la base no devuelve
    ni deja escribir filas de otra organización."""

    def setUp(self):
        sembrar()

    def contar_crudo(self) -> int:
        with connection.cursor() as cursor:
            cursor.execute(f'SELECT count(*) FROM "{AmbitoPropio._meta.db_table}"')
            return cursor.fetchone()[0]

    def test_la_base_es_postgresql_con_un_rol_que_respeta_rls(self):
        self.assertEqual(connection.vendor, "postgresql")
        with connection.cursor() as cursor:
            cursor.execute("SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user")
            self.assertEqual(cursor.fetchone(), (False, False), "Con superusuario o BYPASSRLS esta prueba no prueba nada")

    def test_sql_crudo_solo_ve_su_organizacion(self):
        with con_organizacion("100"):
            self.assertEqual(self.contar_crudo(), 2)
            self.assertEqual(AmbitoPropio.todas_las_organizaciones.count(), 2)
        with con_organizacion(TODAS):
            self.assertEqual(self.contar_crudo(), 3)

    def test_sin_organizacion_no_hay_filas(self):
        self.assertEqual(self.contar_crudo(), 0)
        self.assertEqual(AmbitoPropio.objects.count(), 0)

    def test_sin_organizacion_no_se_escribe_una_fila_sin_organizacion(self):
        with con_organizacion(""):
            with self.assertRaises((ProgrammingError, IntegrityError)), transaction.atomic():
                with connection.cursor() as cursor:
                    cursor.execute(
                        f'INSERT INTO "{AmbitoPropio._meta.db_table}" (organizacion_id, proyecto, codigo, nombre, activo) VALUES (%s, %s, %s, %s, true)',
                        ["", "P-014", "HUECO", "Sin organización"],
                    )

    def test_no_se_escribe_en_otra_organizacion(self):
        with con_organizacion("100"):
            with self.assertRaises((ProgrammingError, IntegrityError)), transaction.atomic():
                with connection.cursor() as cursor:
                    cursor.execute(
                        f'INSERT INTO "{AmbitoPropio._meta.db_table}" (organizacion_id, proyecto, codigo, nombre, activo) VALUES (%s, %s, %s, %s, true)',
                        ["200", "P-014", "INTRUSO", "Intruso"],
                    )
