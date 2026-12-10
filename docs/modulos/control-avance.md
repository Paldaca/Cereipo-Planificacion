# Módulo `control_avance` (Tarjetas `12.5` y `12.6`)

> Estado: esqueleto modular creado en Fase 0. Implementación en Fase 4 (`12.5`, `12.6`).

## Por qué existe esta app
Orquesta la lectura de `planificacion.services` (plan) y `fuente_documental.services` (realidad) sin importar modelos ajenos (D-19) para calcular los indicadores del dashboard y emitir **cortes de avance verificados (§9.1)**.

## Indicadores y reglas
- **Avance real ponderado por horas:** $\frac{\sum (\text{horas}_i \times \%_{\text{real},i})}{\sum \text{horas}_i}$.
- **Atrasos por disciplina:** días de desvío vs fecha planificada del hito, clasificados por severidad/semáforo.
- **Productos sin línea base:** productos activos sin horas o sin fechas en la versión vigente.
- **Completitud y modo (`12.6`):** muestra explícitamente si el proyecto opera en modo `Documental`, `Mixto` o `Manual` y el `%` de productos con horas, fechas y datos documentales.
- **Cortes verificados (§9.1):** consulta el cursor del dueño, sincroniza si hay atraso y guarda `sincronizado_hasta`; si `Control de Documentos` no responde, exige confirmación explícita y deja el corte marcado.

## Estructura prevista (`backend/control_avance/`)
- `models.py`: `CorteAvance` (con `sincronizado_hasta`, `confirmacion_sin_dueno`, snapshot JSON y RLS D-27).
- `services/`:
  - `avance_ponderado.py`: cálculo ponderado por horas (real vs planificado).
  - `atrasos.py`: atrasos por disciplina y semáforo por producto.
  - `completitud.py`: métricas de completitud y modo de operación D-24.
  - `cortes.py`: verificación §9.1 y persistencia de cortes.
  - `exportacion.py`: exportación `.xlsx` del tablero filtrado.
