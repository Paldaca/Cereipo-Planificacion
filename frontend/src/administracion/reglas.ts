// Reglas del acceso en dos capas (D-42). Sin React ni estado: el backend de
// cada app implementa las mismas cuando el panel tenga API (tarea 2.3c).
import { PERMISO_GESTIONAR, PERMISO_VER_TODOS } from './configuracion'
import type { AccesoShell, AmbitoPropio, DatosPanel } from './tipos'

// Capa 1: el acceso que el Shell le da a la persona en el proyecto. Si no hay,
// la persona no entra a la app ahí y el panel no la muestra.
export function accesoEnProyecto(
  datos: DatosPanel,
  personaId: string,
  proyecto: string,
): AccesoShell | undefined {
  return datos.accesos.find((a) => a.personaId === personaId && a.proyecto === proyecto)
}

export function tienePermiso(
  datos: DatosPanel,
  personaId: string,
  proyecto: string,
  permiso: string,
): boolean {
  return accesoEnProyecto(datos, personaId, proyecto)?.permisos.includes(permiso) ?? false
}

// Quién puede usar el panel en un proyecto (D-42): el administrador de la
// organización, siempre, o quien tiene el permiso del panel en su rol
// efectivo del proyecto (un gerente, solo en sus proyectos). Entrar al panel
// no da permisos de negocio: ver todos los ámbitos sigue dependiendo del rol.
export type MotivoAdministracion = 'admin-organizacion' | 'rol-proyecto'

export function motivoAdministracion(
  datos: DatosPanel,
  personaId: string,
  proyecto: string,
): MotivoAdministracion | null {
  if (datos.adminsOrganizacion.includes(personaId)) return 'admin-organizacion'
  if (tienePermiso(datos, personaId, proyecto, PERMISO_GESTIONAR)) return 'rol-proyecto'
  return null
}

export function puedeAdministrar(datos: DatosPanel, personaId: string, proyecto: string): boolean {
  return motivoAdministracion(datos, personaId, proyecto) !== null
}

export function veTodos(datos: DatosPanel, personaId: string, proyecto: string): boolean {
  return PERMISO_VER_TODOS !== null && tienePermiso(datos, personaId, proyecto, PERMISO_VER_TODOS)
}

// Personas que el panel puede listar: solo las que el Shell deja entrar.
export function personasConAcceso(datos: DatosPanel, proyecto: string) {
  return datos.personas.filter((p) => accesoEnProyecto(datos, p.id, proyecto) !== undefined)
}

// Capa 2: los ámbitos propios activos que ve la persona en el proyecto.
// Sin acceso en el Shell: ninguno, aunque tenga asignaciones guardadas.
export function ambitosVisibles(
  datos: DatosPanel,
  personaId: string,
  proyecto: string,
): AmbitoPropio[] {
  if (!accesoEnProyecto(datos, personaId, proyecto)) return []
  const activos = datos.ambitos.filter((a) => a.proyecto === proyecto && a.activo)
  if (veTodos(datos, personaId, proyecto)) return activos
  const asignados = new Set(
    datos.asignaciones
      .filter((a) => a.proyecto === proyecto && a.personaId === personaId)
      .map((a) => a.ambito),
  )
  return activos.filter((a) => asignados.has(a.codigo))
}

export function estaAsignada(
  datos: DatosPanel,
  personaId: string,
  proyecto: string,
  ambito: string,
): boolean {
  return datos.asignaciones.some(
    (a) => a.proyecto === proyecto && a.ambito === ambito && a.personaId === personaId,
  )
}

export type ErrorAmbito = { campo: 'codigo' | 'nombre'; mensaje: string }

export function validarAmbitoNuevo(
  datos: DatosPanel,
  proyecto: string,
  codigo: string,
  nombre: string,
): ErrorAmbito | null {
  if (!/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(codigo)) {
    return {
      campo: 'codigo',
      mensaje: 'Usa de 2 a 20 mayúsculas, números o guiones, sin espacios.',
    }
  }
  if (datos.ambitos.some((a) => a.proyecto === proyecto && a.codigo === codigo)) {
    return { campo: 'codigo', mensaje: 'Ya existe uno con ese código en el proyecto.' }
  }
  if (nombre.trim().length < 3) {
    return { campo: 'nombre', mensaje: 'Escribe un nombre de al menos 3 letras.' }
  }
  return null
}
