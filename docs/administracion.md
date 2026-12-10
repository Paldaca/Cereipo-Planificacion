# Panel de administración de la app

> **Obligatorio en toda app de la suite** (D-42). Tarea 2.3c. Revisado:
> 2026-11-16. Diseño y requisitos: `docs/suite/modelo-de-acceso.md` §9 del
> repo Cereipo Shell; manifiesto: `docs/suite/contratos.md` §4.

## Para qué sirve

El acceso a una app tiene dos capas:

| Capa | Decide | Dónde |
|---|---|---|
| **1 · Shell** | Si la persona entra a la app, en qué proyecto, con qué rol y sobre qué disciplinas | Consola de accesos del Shell |
| **2 · App** | A cuáles **ámbitos propios** de la app tiene acceso (en Nómina, qué nóminas) | **Este panel** |

El panel solo **reduce** lo que el Shell permite: no crea roles, no cambia el
rol de nadie y solo lista personas que el Shell ya deja entrar en ese proyecto.

## Quién entra

| Quién | Dónde | Por qué |
|---|---|---|
| **Administrador de la organización** (`es_admin_organizacion` del payload) | Todos los proyectos | Siempre hay alguien que puede repartir, aunque el proyecto sea nuevo o no tenga responsable. No le da permisos de negocio: ver el contenido de un ámbito sigue dependiendo de su rol |
| Quien tiene `<codigo>:administracion:gestionar` en su rol del proyecto (un gerente, un jefe de RRHH) | Solo sus proyectos | Reparte sin depender de TI |

La regla está en `motivoAdministracion` (`reglas.ts`). En el prototipo, el
selector «Ver como» de la franja prueba los tres casos: Pedro (gerente),
Carlos (administrador de la organización) y Laura (analista).

## Qué trae la plantilla

`frontend/src/administracion/`, en la ruta `/proyectos/{proyecto}/administracion/`
(o `/administracion/` para elegir proyecto):

| Archivo | Qué es |
|---|---|
| `configuracion.ts` | **Lo que cada app ajusta:** código, nombre, `requiereProyecto` y el ámbito propio (`AMBITO_PROPIO`, «grupo» en la plantilla). Permisos derivados: `<codigo>:administracion:gestionar` y `<codigo>:<recurso>:ver-todos` |
| `reglas.ts` | Las reglas, sin React: quién usa el panel (administrador de la organización o permiso del panel), quién ve todos, qué ámbitos ve cada persona, validación del alta. El backend implementa las mismas |
| `tipos.ts` | Lo que viene del Shell (personas, acceso por proyecto) y lo que es de la app (ámbitos, asignaciones, bitácora) |
| `datosEjemplo.ts` | Datos de ejemplo del prototipo |
| `PanelAdministracion.tsx` | Pestañas: ámbitos propios (crear, desactivar, asignar personas), acceso (rol en el Shell y qué ve cada persona) y bitácora |
| `administracion.css` | Estilos con los tokens del sistema de diseño (§11), bajo `.adm` |

**Estado: prototipo con datos de ejemplo.** No hay sesión, API ni modelos:
los cambios viven en memoria. Una franja lo avisa en pantalla.

## Al crear una app desde la plantilla

1. En `configuracion.ts`: `APP` con el código y nombre de la app, y
   `AMBITO_PROPIO` con el recurso de la app (`nominas`, `tableros`) o `null`
   si no reparte acceso por un recurso propio. Sin ámbito propio, el panel
   queda con las pestañas Acceso y Bitácora, y ahí va la configuración propia
   de la app en el proyecto.
2. En el manifiesto (cuando exista): el permiso
   `<codigo>:administracion:gestionar`, la entrada de menú `administracion` y
   un rol sugerido con ese permiso (por convención, `administrador`). Si hay
   ámbito propio, también `<codigo>:<recurso>:ver-todos`.
3. Cumplir la lista de `modelo-de-acceso.md` §9.1 del Shell.

## Lo que falta (con el kit, 2.5)

| Pieza | Qué hará |
|---|---|
| Modelos | `AmbitoPropio` (organización, proyecto, código, nombre, activo) y `AsignacionAmbito` (ámbito, `persona_id`), filtrados por organización (RLS, D-27) |
| API | `/api/administracion/` protegida con `request.cereipo.puede(PERMISO_GESTIONAR, proyecto=…)`; personas desde los datos maestros del Shell |
| Uso en la app | Toda consulta de negocio sobre un ámbito propio aplica `ambitosVisibles` (`reglas.ts`) en el backend |
| Pruebas | Las de `reglas.ts` como casos compartidos entre el backend y el frontend, como hace la consola del Shell |
