# PLAN_ACTIVO — Planificación (`planificacion` · v1 mínima F12)

> Plan vivo de micro-entregas. Reglas en [`AGENT_RULES.md`](AGENT_RULES.md).
> Etapas previas cerradas en local: [`HISTORIAL_FASES.md`](HISTORIAL_FASES.md).

## 1. Fase 4 · Control de avance y dashboard (`12.5` y `12.6`)
- [x] Fase 0–3 en local (`config/`, `fuente_documental` `12.1`, `planificacion` `12.3`–`12.4`)
- [ ] Implementar `backend/control_avance/`: modelo `CorteAvance` con RLS y `services/` (`avance_ponderado.py`, `atrasos.py`, `completitud.py`, `cortes.py` con verificación §9.1, `exportacion.py`)
- [ ] Implementar API REST de cortes y dashboard en `control_avance`
- [ ] Implementar SPA React en `frontend/` (`@cereipo/embed` + `@cereipo/ui` + `Cereipo_desing_system.md`): programación de línea base, fuente documental/respaldo manual `D-24` y dashboard de avance
- [ ] Consolidar migración desde proyecto previo (retirar `backend/Planificacion/` residual cuando cierre la integración local) y fijar `cereipo-sso` por tag

## 2. Fuera de alcance de v1 mínima (v1.1 / posterior)
- [ ] `12.2` Migración del tablero Kanban de Paldaca
- [ ] `12.7` Almacenamiento en R2
