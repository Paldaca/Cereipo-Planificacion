// Tipos del panel de administración (D-42, modelo-de-acceso.md §9 del Shell).

// Lo que viene del Shell. La app no lo edita: es copia de los datos maestros
// y del acceso calculado por el Shell (capa 1).
export type Persona = {
  id: string // persona_id del Shell (D-25)
  nombre: string
  cargo: string
}

export type AccesoShell = {
  personaId: string
  proyecto: string
  rol: string
  // De dónde sale el rol efectivo en el Shell, solo para mostrarlo.
  origen: 'proyecto' | 'area' | 'organizacion'
  permisos: string[]
}

export type Proyecto = {
  codigo: string
  nombre: string
}

// Lo que es de la app (capa 2): sus ámbitos propios y a quién se le asignan.
export type AmbitoPropio = {
  proyecto: string
  codigo: string
  nombre: string
  activo: boolean
}

export type AsignacionAmbito = {
  proyecto: string
  ambito: string
  personaId: string
}

export type EntradaBitacora = {
  fecha: string // ISO
  proyecto: string
  quien: string
  accion: string
}

export type DatosPanel = {
  // Quién está usando el panel (en la app real: request.cereipo).
  usuarioId: string
  organizacion: string
  // Personas con es_admin_organizacion en el Shell. En la app real solo llega
  // la marca del usuario que pregunta (payload, contratos §1.2).
  adminsOrganizacion: string[]
  proyectos: Proyecto[]
  personas: Persona[]
  accesos: AccesoShell[]
  ambitos: AmbitoPropio[]
  asignaciones: AsignacionAmbito[]
  bitacora: EntradaBitacora[]
}
