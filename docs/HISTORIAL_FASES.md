# HISTORIAL_FASES — Planificación (`planificacion`)

> **Archivo histórico de solo referencia (no adjuntar con `@` en sesiones activas).**
> Micro-entregas en curso: [`PLAN_ACTIVO.md`](PLAN_ACTIVO.md).

| Fase local | Alcance | Qué quedó implementado en local |
|---|---|---|
| **Fase 0** | Arranque desde plantilla | Estructura `backend/config/` (`APP_CODIGO = "planificacion"`, puertos `8103`/`5193`, Redis `/4`, Docker `8054`), manifiesto `/.well-known/cereipo-app.json` y `.importlinter` (`D-19`). |
| **Fase 1** | Documentación base | Documentación técnica de módulos en `docs/modulos/`. |
| **Fase 2 (`12.1`)** | Fuente documental | App `fuente_documental`: modelos con RLS (`0001_initial`, `0002_activar_rls`), `services/` (`feed_documentos.py`, `reconciliacion.py`, `respaldo_manual.py`, `consultas.py`), API `/api/fuente-documental/*` y comando `sincronizar_feeds`. |
| **Fase 3 (`12.3`, `12.4`)** | Línea base e hitos | App `planificacion`: modelos con RLS (`ReglaAvanceProyecto`, `VersionLineaBase`, `PlanProducto`, `HitoPlanificado`), `services/` (`reglas_avance.py`, `versiones.py`, `plan_producto.py`, `hitos.py`, `importacion_excel.py`, `consultas.py`), historial visible `cereipo_sso.historial` y API `/api/proyectos/<proyecto>/programacion/...`. |
