# AI_CONTEXT — Planificación (Cereipo)

> Enciclopedia técnica para asistentes de IA e ingeniería.
> Reglas: [`AGENT_RULES.md`](AGENT_RULES.md) · Trabajo en curso: [`PLAN_ACTIVO.md`](PLAN_ACTIVO.md). Revisado: 2026-12-10.

## 1. Qué es

**Planificación** (`APP_CODIGO = "planificacion"`) gestiona la línea base de productos, horas presupuestadas, hitos planificados y control de avance ponderado por horas dentro del **Shell** de Cereipo (`iframe`). Esta v1 mínima cubre la **Fase 12 (F12)** sin migrar aún el Kanban de Paldaca (`12.2`).

| Le toca | No le toca (y dónde va) |
|---|---|
| Consumir feed de `Control de Documentos` (`documentos.producto`, `emitido`, `dictamen_registrado`) + respaldo manual `D-24` | Login, cuentas, personas, organizaciones, clientes, proyectos, disciplinas y calendario → **Shell** |
| Reglas de avance, horas presupuestadas, hitos y versiones inmutables de línea base (`12.3`, `12.4`) | Lista maestra, revisiones, transmittals y dictámenes → **Control de Documentos** |
| Dashboard de avance ponderado, atrasos, completitud y cortes verificados §9.1 (`12.5`, `12.6`) | Códigos → **Códigos** |

## 2. Estado actual (alineado al código)

- **Implementado en local:** `config/` (puertos `8103`/`5193`, Redis `/4`, Docker `8054`), `salud/`, `identidad/`, `administracion/`, `fuente_documental` (`12.1`) y `planificacion` (`12.3`, `12.4` con RLS y `cereipo_sso.historial`).
- **En curso:** `control_avance` (`12.5`, `12.6`) y SPA React en `frontend/` (ver [`PLAN_ACTIVO.md`](PLAN_ACTIVO.md)).

## 3. Stack

Python 3.12 · Django 6.1 · DRF · PostgreSQL (`cereipo_planificacion` con RLS `D-27`) · Redis (DB `4`, `D-31`) · `cereipo-sso` (`v0.5.0` en `requirements.txt`) · `openpyxl` · React 19 + Vite (`@cereipo/embed`, `@cereipo/ui`). Puertos: API **8103**, web **5193**, Docker **8054**.

## 4. Arquitectura modular (`D-19`) e invariantes

Monolito modular verificado con `backend/.importlinter` (`lint-imports`):
- **Apps base:** `salud`, `identidad`, `administracion`.
- **Apps de dominio (`services/`):** `fuente_documental` (feed + respaldo manual `D-24`), `planificacion` (líneas base, horas, hitos), `control_avance` (avance ponderado, atrasos, completitud y cortes §9.1).

1. **Frontera `D-19`:** toda lógica vive en `<app>/services/`; prohibido importar `models` entre apps de dominio.
2. **Un dueño por atributo (`D-28`):** atributos de `Control de Documentos` son solo lectura cuando llegan por feed; editables solo en `origen="manual"`.
3. **Feed idempotente (`D-22`) y autonomía (`D-24`):** consumir vía `ConsumidorFeed`, reconciliar con huella SHA-256 y soportar operación manual con indicador de completitud.
4. **Cortes verificados (§9.1):** consultar cursor del dueño y registrar `sincronizado_hasta` (o exigir confirmación explícita).
5. **Multitenancy y seguridad (`D-03`, `D-04`, `D-10`, `D-27`, `D-31`):** `ModeloDeOrganizacion` + `ActivarRLS`, cookie `cereipo_planificacion_sesion` sin dominio, sin `localhost` fijo.
6. **Apps locales autorizadas (`backend/config/test_arquitectura.py`):** `salud`, `identidad`, `administracion`, `fuente_documental`, `planificacion`, `control_avance`.

## 5. Mapa rápido

| Documento | Para qué |
|---|---|
| [`AGENT_RULES.md`](AGENT_RULES.md) | Protocolo MFI, prohibiciones, código > docs y cierre |
| [`PLAN_ACTIVO.md`](PLAN_ACTIVO.md) · [`HISTORIAL_FASES.md`](HISTORIAL_FASES.md) | Micro-entregas abiertas e historial local |
| [`administracion.md`](administracion.md) · [`modulos/identidad.md`](modulos/identidad.md) | Panel D-42, SSO y roles (`Planificador`, `Gerente de proyecto`, `Administrador`) |
| [`modulos/fuente-documental.md`](modulos/fuente-documental.md) | App `fuente_documental` (`12.1`) y respaldo manual `D-24` |
| [`modulos/programacion.md`](modulos/programacion.md) | App `planificacion` (`12.3`, `12.4`) |
| [`modulos/control-avance.md`](modulos/control-avance.md) | App `control_avance` (`12.5`, `12.6`) y cortes §9.1 |

Suite transversal en `Cereipo Shell/docs/`: `PLAN_ACTIVO.md`, `suite/contratos.md`, `suite/metodologia-integracion.md`, `Cereipo_desing_system.md`.
