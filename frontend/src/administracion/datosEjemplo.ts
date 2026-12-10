// Datos de ejemplo del panel (prototipo de la tarea 2.3c). Cuando la plantilla
// tenga el kit (2.5), personas y accesos vienen del Shell y lo demás de la API.
// Casos para «Ver como»: Pedro (gerente: administra P-014, no P-020), Carlos
// (administrador de la organización: administra todos los proyectos) y Laura
// (analista: no administra).
import type { DatosPanel } from './tipos'

const ADMINISTRADOR = [
  'ejemplo:administracion:gestionar',
  'ejemplo:grupos:ver-todos',
  'ejemplo:grupos:ver',
]
const SUPERVISOR = ['ejemplo:grupos:ver-todos', 'ejemplo:grupos:ver']
const ANALISTA = ['ejemplo:grupos:ver']

export function datosEjemplo(): DatosPanel {
  return {
    usuarioId: 'p-pedro',
    organizacion: 'Ingeniería XYZ',
    adminsOrganizacion: ['p-carlos'],
    proyectos: [
      { codigo: 'P-014', nombre: 'Planta de tratamiento Norte' },
      { codigo: 'P-020', nombre: 'Ampliación muelle Sur' },
    ],
    personas: [
      { id: 'p-pedro', nombre: 'Pedro Ramírez', cargo: 'Gerente de proyecto' },
      // Administrador de la organización, sin rol en esta app.
      { id: 'p-carlos', nombre: 'Carlos Díaz', cargo: 'Coordinador de TI' },
      { id: 'p-marta', nombre: 'Marta Rivas', cargo: 'Jefa de RRHH' },
      { id: 'p-laura', nombre: 'Laura Méndez', cargo: 'Analista de RRHH' },
      { id: 'p-jose', nombre: 'José Pérez', cargo: 'Asistente administrativo' },
      { id: 'p-ana', nombre: 'Ana Soto', cargo: 'Ingeniera civil' },
    ],
    accesos: [
      { personaId: 'p-pedro', proyecto: 'P-014', rol: 'administrador', origen: 'proyecto', permisos: ADMINISTRADOR },
      { personaId: 'p-marta', proyecto: 'P-014', rol: 'supervisor', origen: 'organizacion', permisos: SUPERVISOR },
      { personaId: 'p-laura', proyecto: 'P-014', rol: 'analista', origen: 'proyecto', permisos: ANALISTA },
      { personaId: 'p-jose', proyecto: 'P-014', rol: 'analista', origen: 'organizacion', permisos: ANALISTA },
      { personaId: 'p-pedro', proyecto: 'P-020', rol: 'analista', origen: 'organizacion', permisos: ANALISTA },
      { personaId: 'p-marta', proyecto: 'P-020', rol: 'supervisor', origen: 'organizacion', permisos: SUPERVISOR },
      { personaId: 'p-ana', proyecto: 'P-020', rol: 'analista', origen: 'proyecto', permisos: ANALISTA },
    ],
    ambitos: [
      { proyecto: 'P-014', codigo: 'OBRA', nombre: 'Grupo de obra', activo: true },
      { proyecto: 'P-014', codigo: 'OFICINA', nombre: 'Grupo de oficina', activo: true },
      { proyecto: 'P-014', codigo: 'CONF', nombre: 'Grupo confidencial', activo: true },
      { proyecto: 'P-014', codigo: 'ANTIGUO', nombre: 'Grupo 2025', activo: false },
      { proyecto: 'P-020', codigo: 'OBRA', nombre: 'Grupo de obra', activo: true },
    ],
    asignaciones: [
      { proyecto: 'P-014', ambito: 'OBRA', personaId: 'p-laura' },
      { proyecto: 'P-014', ambito: 'OBRA', personaId: 'p-jose' },
      { proyecto: 'P-014', ambito: 'OFICINA', personaId: 'p-jose' },
      { proyecto: 'P-020', ambito: 'OBRA', personaId: 'p-ana' },
    ],
    bitacora: [
      { fecha: '2026-11-14T09:12:00', proyecto: 'P-014', quien: 'Pedro Ramírez', accion: 'Creó el grupo «Grupo confidencial» (CONF)' },
      { fecha: '2026-11-14T09:15:00', proyecto: 'P-014', quien: 'Pedro Ramírez', accion: 'Asignó a José Pérez al grupo «Grupo de oficina»' },
      { fecha: '2026-11-13T16:40:00', proyecto: 'P-014', quien: 'Pedro Ramírez', accion: 'Desactivó el grupo «Grupo 2025»' },
    ],
  }
}
