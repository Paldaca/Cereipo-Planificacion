# Módulo `planificacion` (Tarjetas `12.3` y `12.4`)

> Estado: implementado y verificado (Fase 3 · Tarjetas `12.3` y `12.4`).

## Por qué existe esta app
Es el dueño exclusivo del **plan del Planificador**: reglas de avance por proyecto, versiones inmutables de línea base, horas presupuestadas por producto y fechas planificadas por hito.

## Reglas clave
- No crea productos documentales de `Control de Documentos` (recibe productos por código vía `fuente_documental.services`).
- Solo una versión de línea base está `vigente` por proyecto; solo un `borrador` es editable; `vigente` e `historica` son inmutables.
- Al publicar un nuevo borrador cuando ya existe una versión `vigente`, la anterior pasa automáticamente a `historica` (exigiendo `motivo_cambio`).
- Todo cambio relevante queda registrado en el historial visible (`cereipo_sso.historial` + `<HistorialRegistro />`).

## Estructura implementada (`backend/planificacion/`)
- `models.py` + `migrations/` (`0001_initial`, `0002_activar_rls`): `ReglaAvanceProyecto`, `VersionLineaBase`, `PlanProducto`, `HitoPlanificado` (todos con RLS D-27).
- `services/`:
  - `versiones.py`: crear borrador, clonar desde versión previa, publicar (archivando la vigente anterior) y comparar versiones.
  - `plan_producto.py`: carga individual y en lote de horas/observaciones, listado cruzado con `fuente_documental` marcando `sin_linea_base`.
  - `hitos.py`: validación y sincronización de fechas y pesos por hito.
  - `reglas_avance.py`: porcentajes configurables por estado documental e hitos estándar del proyecto.
  - `importacion_excel.py`: descarga de plantilla `.xlsx` pre-poblada e importación masiva atómica con rollback ante error.
  - `consultas.py`: API interna de solo lectura para `control_avance` (D-19).
- `views.py` / `urls.py`: endpoints bajo `/api/proyectos/<proyecto>/programacion/...` protegidos con permisos `planificacion:programacion:ver|editar|versionar`.
