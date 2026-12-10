// Lo que cada app ajusta al nacer de la plantilla (D-42).
// El panel de administración es obligatorio; el ámbito propio no: si la app
// no reparte acceso por un recurso suyo, pon AMBITO_PROPIO en null.

export const APP = {
  codigo: 'planificacion',
  nombre: 'Planificación',
  // true: el panel vive en /proyectos/{proyecto}/administracion/ (contratos §4).
  requiereProyecto: true,
}

export type AmbitoPropioConfig = {
  // Recurso en los permisos: <codigo>:<recurso>:ver-todos. Nómina: 'nominas'.
  recurso: string
  singular: string
  plural: string
}

export const AMBITO_PROPIO = null as AmbitoPropioConfig | null

// Permisos que el manifiesto debe declarar (contratos §4).
export const PERMISO_GESTIONAR = `${APP.codigo}:administracion:gestionar`
export const PERMISO_VER_TODOS = AMBITO_PROPIO
  ? `${APP.codigo}:${AMBITO_PROPIO.recurso}:ver-todos`
  : null

export function mayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

// Ruta del panel (D-42): por proyecto si la app trabaja por proyecto.
export function rutaPanel(proyecto: string | null): string {
  return APP.requiereProyecto && proyecto
    ? `/proyectos/${proyecto}/administracion/`
    : '/administracion/'
}

// Lee el proyecto de /proyectos/{proyecto}/administracion/. null si la ruta no
// es del panel; '' si es /administracion/ sin proyecto.
export function proyectoDeRuta(ruta: string): string | null {
  const conProyecto = /^\/proyectos\/([^/]+)\/administracion\/?$/.exec(ruta)
  if (conProyecto) return decodeURIComponent(conProyecto[1])
  if (/^\/administracion\/?$/.test(ruta)) return ''
  return null
}
