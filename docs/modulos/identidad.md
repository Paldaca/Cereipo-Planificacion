# Módulo `identidad`

> Estado: heredado de la plantilla `Cereipo App Ejemplo` y adaptado a `planificacion`.

## Responsabilidad
- Consumir el payload de identidad del **Shell** vía `cereipo-sso` (sin login propio, D-04).
- Exponer `GET /api/yo/` para la SPA React.
- Validar permisos declarados en `backend/config/manifiesto.py` por rol y proyecto:
  - **Administrador de Planificación**: acceso total + panel D-42.
  - **Planificador**: dashboard, cortes verificados, línea base, versiones y fuente documental.
  - **Gerente de proyecto**: solo lectura de dashboard, línea base y fuente documental.
- Sincronizar maestros del Shell (`shell.proyectos`, `shell.disciplinas`, `shell.personas`, `shell.calendario`) vía `ConsumidorFeed` en la Fase 2.
