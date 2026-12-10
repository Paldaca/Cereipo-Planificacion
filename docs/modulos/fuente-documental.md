# Módulo `fuente_documental` (Tarjeta `12.1` + Respaldo D-24)

> Estado: implementado y verificado (Fase 2 · Tarjeta `12.1` + respaldo manual D-24).

## Por qué existe esta app
Es la **capa de frontera (anti-corrupción)** que consume los eventos publicados por `Control de Documentos` y provee el respaldo manual cuando una organización opera sin `Control de Documentos` (D-24). Separa físicamente los atributos cuyo dueño es `Control de Documentos` (D-28) del plan propio de `Planificación`.

## Eventos consumidos (`ConsumidorFeed`, D-22)
- `documentos.producto` — alta, edición y cambio de estado en lista maestra.
- `documentos.emitido` — emisiones y transmittals con fecha efectiva.
- `documentos.dictamen_registrado` — dictámenes y su efecto (`cierra_ciclo`, `exige_nueva_revision`, `informativo`).

## Estructura prevista (`backend/fuente_documental/`)
- `models.py`: `ProductoProyectado`, `EmisionProyectada`, `DictamenProyectado`, `EstadoSincronizacion` (todos `ModeloDeOrganizacion` + RLS D-27).
- `services/`:
  - `feed_documentos.py`: consumo incremental con cursor y firma de servicio D-16 (`feed-documentos`).
  - `reconciliacion.py`: comparación contra `/api/feed/instantanea/` por huella SHA-256.
  - `respaldo_manual.py`: alta/edición manual de productos y registro de avance manual (D-24).
  - `consultas.py`: API interna de solo lectura que consumen `programacion` y `control_avance`.
