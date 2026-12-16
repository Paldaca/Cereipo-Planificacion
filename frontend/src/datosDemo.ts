export type RolDemo = 'planificador' | 'gerente-proyecto'
export type ModoFuente = 'documental' | 'mixto' | 'manual'
export type DisciplinaCodigo = 'PRO' | 'CIV' | 'ELE' | 'MEC' | 'INS'
export type OrigenProducto = 'feed' | 'manual'
export type NivelAtraso = 'al_dia' | 'por_vencer' | 'atrasado' | 'critico' | 'sin_linea_base'
export type EstadoDocumental =
  | 'Pendiente'
  | 'En elaboración (E01)'
  | 'Revisión interna (E02)'
  | 'Emitido IFR'
  | 'Emitido IFA'
  | 'Emitido IFC'
  | 'Con observaciones'

export interface HitoPlanificadoDemo {
  id: string
  codigoHito: 'E01' | 'E02' | 'IFR' | 'IFA' | 'IFC'
  etiqueta: string
  porcentajeObjetivo: number
  fechaPlanificada: string // YYYY-MM-DD
  cumplido: boolean
  fechaReal?: string
}

export interface ProductoDemo {
  id: string
  proyecto: string
  codigo: string
  titulo: string
  disciplina: DisciplinaCodigo
  origen: OrigenProducto
  estadoDocumental: EstadoDocumental
  ultimaEmision: string
  ultimoDictamen: string
  porcentajeDocumental: number
  porcentajeManual: number | null
  tieneLineaBase: boolean
  horasPresupuestadas: number | null
  fechaCorteObjetivo: string | null
  responsable: string
  revisionActual: string
  hashSincronizacion: string
  actualizadoEn: string
  hitos: HitoPlanificadoDemo[]
}

export interface VersionLineaBaseDemo {
  id: string
  proyecto: string
  codigo: string
  nombre: string
  estado: 'borrador' | 'vigente' | 'historica'
  creadaEn: string
  publicadaEn: string | null
  creadaPor: string
  productosCubiertos: number
  horasTotales: number
  nota: string
}

export interface ReglaAvanceDemo {
  proyecto: string
  nombre: string
  hitos: Array<{
    codigo: 'E01' | 'E02' | 'IFR' | 'IFA' | 'IFC'
    etiqueta: string
    porcentaje: number
  }>
}

export interface EstadoFeedEntidad {
  entidad: 'documentos.producto' | 'documentos.emitido' | 'documentos.dictamen_registrado'
  etiqueta: string
  ultimoCursor: string
  ultimaSincronizacion: string
  registrosRecibidos: number
  estado: 'sincronizado' | 'pendiente' | 'desfase_manual'
  hashLote: string
}

export interface CorteVerificadoDemo {
  id: string
  proyecto: string
  fechaCorte: string
  registradoEn: string
  registradoPor: string
  avancePonderado: number
  avancePlanificado: number
  horasTotales: number
  horasGanadas: number
  productosSinLineaBase: number
  hashIntegridad: string
  nota: string
}

export interface ProyectoDemoInfo {
  codigo: string
  nombre: string
  cliente: string
  fechaCorte: string
}

export const DISCIPLINAS: Record<DisciplinaCodigo, { nombre: string; color: string }> = {
  PRO: { nombre: 'Procesos', color: '#38AFA8' },
  CIV: { nombre: 'Civil', color: '#6BA3EB' },
  MEC: { nombre: 'Mecánica', color: '#9883E8' },
  ELE: { nombre: 'Electricidad', color: '#4DC58D' },
  INS: { nombre: 'Instrumentación', color: '#E09F3E' },
}

export const PROYECTOS_DEMO: ProyectoDemoInfo[] = [
  {
    codigo: 'PRY-01',
    nombre: 'Planta de Tratamiento Sur · Fase II',
    cliente: 'Hidrológica Metropolitana',
    fechaCorte: '2026-12-10',
  },
  {
    codigo: 'PRY-02',
    nombre: 'Subestación Eléctrica Norte 115 kV',
    cliente: 'Corporación Eléctrica Regional',
    fechaCorte: '2026-12-10',
  },
]

export const REGLAS_INICIALES: Record<string, ReglaAvanceDemo> = {
  'PRY-01': {
    proyecto: 'PRY-01',
    nombre: 'Regla estándar ingeniería 0 / 50 / 80 / 80 / 100',
    hitos: [
      { codigo: 'E01', etiqueta: 'Inicio / Borrador', porcentaje: 0 },
      { codigo: 'E02', etiqueta: 'Revisión interdisciplinaria', porcentaje: 50 },
      { codigo: 'IFR', etiqueta: 'Emitido para Revisión (IFR)', porcentaje: 80 },
      { codigo: 'IFA', etiqueta: 'Emitido para Aprobación (IFA)', porcentaje: 80 },
      { codigo: 'IFC', etiqueta: 'Emitido para Construcción (IFC)', porcentaje: 100 },
    ],
  },
  'PRY-02': {
    proyecto: 'PRY-02',
    nombre: 'Regla estándar subestaciones 0 / 40 / 75 / 90 / 100',
    hitos: [
      { codigo: 'E01', etiqueta: 'Inicio / Borrador', porcentaje: 0 },
      { codigo: 'E02', etiqueta: 'Revisión interna', porcentaje: 40 },
      { codigo: 'IFR', etiqueta: 'Emitido IFR', porcentaje: 75 },
      { codigo: 'IFA', etiqueta: 'Emitido IFA', porcentaje: 90 },
      { codigo: 'IFC', etiqueta: 'Emitido IFC', porcentaje: 100 },
    ],
  },
}

export const VERSIONES_INICIALES: VersionLineaBaseDemo[] = [
  {
    id: 'lb-02-pry01',
    proyecto: 'PRY-01',
    codigo: 'LB-02',
    nombre: 'Reprogramación Adenda #1 (Vigente)',
    estado: 'vigente',
    creadaEn: '2026-11-18T09:15:00',
    publicadaEn: '2026-11-20T16:40:00',
    creadaPor: 'M. Rodríguez (Planificador)',
    productosCubiertos: 11,
    horasTotales: 2340,
    nota: 'Incluye ampliación de tren de filtrado e instrumentación.',
  },
  {
    id: 'lb-01-pry01',
    proyecto: 'PRY-01',
    codigo: 'LB-01',
    nombre: 'Línea base contractual inicial',
    estado: 'historica',
    creadaEn: '2026-10-02T08:30:00',
    publicadaEn: '2026-10-05T11:00:00',
    creadaPor: 'M. Rodríguez (Planificador)',
    productosCubiertos: 9,
    horasTotales: 1920,
    nota: 'Alcance original de oferta aprobada.',
  },
  {
    id: 'lb-01-pry02',
    proyecto: 'PRY-02',
    codigo: 'LB-01',
    nombre: 'Línea base ingeniería de detalle',
    estado: 'vigente',
    creadaEn: '2026-11-04T10:00:00',
    publicadaEn: '2026-11-05T14:20:00',
    creadaPor: 'C. Mendoza (Planificador)',
    productosCubiertos: 5,
    horasTotales: 980,
    nota: 'Cronograma base de pórticos y protecciones.',
  },
]

export const PRODUCTOS_INICIALES: ProductoDemo[] = [
  {
    id: 'p-01',
    proyecto: 'PRY-01',
    codigo: 'PRY01-PRO-DT-001',
    titulo: 'Bases de diseño de proceso y balance hídrico',
    disciplina: 'PRO',
    origen: 'feed',
    estadoDocumental: 'Emitido IFC',
    ultimaEmision: '2026-11-22',
    ultimoDictamen: 'Aprobado sin comentarios',
    porcentajeDocumental: 100,
    porcentajeManual: null,
    tieneLineaBase: true,
    horasPresupuestadas: 220,
    fechaCorteObjetivo: '2026-11-25',
    responsable: 'Ing. L. Navarro',
    revisionActual: 'Rev. 0',
    hashSincronizacion: 'sha256:9f82a1c4',
    actualizadoEn: '2026-12-10T08:42:00',
    hitos: [
      { id: 'h-1', codigoHito: 'E02', etiqueta: 'Rev. interna', porcentajeObjetivo: 50, fechaPlanificada: '2026-10-28', cumplido: true, fechaReal: '2026-10-26' },
      { id: 'h-2', codigoHito: 'IFR', etiqueta: 'Emitido IFR', porcentajeObjetivo: 80, fechaPlanificada: '2026-11-10', cumplido: true, fechaReal: '2026-11-08' },
      { id: 'h-3', codigoHito: 'IFC', etiqueta: 'Emitido IFC', porcentajeObjetivo: 100, fechaPlanificada: '2026-11-25', cumplido: true, fechaReal: '2026-11-22' },
    ],
  },
  {
    id: 'p-02',
    proyecto: 'PRY-01',
    codigo: 'PRY01-PRO-PID-004',
    titulo: 'Diagrama P&ID estación de dosificación química',
    disciplina: 'PRO',
    origen: 'feed',
    estadoDocumental: 'Emitido IFA',
    ultimaEmision: '2026-12-03',
    ultimoDictamen: 'Aprobado con comentarios menores',
    porcentajeDocumental: 80,
    porcentajeManual: null,
    tieneLineaBase: true,
    horasPresupuestadas: 260,
    fechaCorteObjetivo: '2026-12-18',
    responsable: 'Ing. L. Navarro',
    revisionActual: 'Rev. B',
    hashSincronizacion: 'sha256:4c18d7e0',
    actualizadoEn: '2026-12-10T08:42:00',
    hitos: [
      { id: 'h-4', codigoHito: 'E02', etiqueta: 'Rev. interna', porcentajeObjetivo: 50, fechaPlanificada: '2026-11-05', cumplido: true, fechaReal: '2026-11-04' },
      { id: 'h-5', codigoHito: 'IFR', etiqueta: 'Emitido IFR', porcentajeObjetivo: 80, fechaPlanificada: '2026-11-20', cumplido: true, fechaReal: '2026-11-19' },
      { id: 'h-6', codigoHito: 'IFA', etiqueta: 'Emitido IFA', porcentajeObjetivo: 80, fechaPlanificada: '2026-12-04', cumplido: true, fechaReal: '2026-12-03' },
      { id: 'h-7', codigoHito: 'IFC', etiqueta: 'Emitido IFC', porcentajeObjetivo: 100, fechaPlanificada: '2026-12-18', cumplido: false },
    ],
  },
  {
    id: 'p-03',
    proyecto: 'PRY-01',
    codigo: 'PRY01-CIV-MC-012',
    titulo: 'Memoria de cálculo losa de cimentación clarificador',
    disciplina: 'CIV',
    origen: 'feed',
    estadoDocumental: 'Con observaciones',
    ultimaEmision: '2026-11-14',
    ultimoDictamen: 'Rechazado · revisar carga sísmica',
    porcentajeDocumental: 50,
    porcentajeManual: null,
    tieneLineaBase: true,
    horasPresupuestadas: 310,
    fechaCorteObjetivo: '2026-11-20',
    responsable: 'Ing. A. Paredes',
    revisionActual: 'Rev. A',
    hashSincronizacion: 'sha256:7d33b812',
    actualizadoEn: '2026-12-10T08:42:00',
    hitos: [
      { id: 'h-8', codigoHito: 'E02', etiqueta: 'Rev. interna', porcentajeObjetivo: 50, fechaPlanificada: '2026-10-30', cumplido: true, fechaReal: '2026-11-02' },
      { id: 'h-9', codigoHito: 'IFR', etiqueta: 'Emitido IFR', porcentajeObjetivo: 80, fechaPlanificada: '2026-11-20', cumplido: false },
      { id: 'h-10', codigoHito: 'IFC', etiqueta: 'Emitido IFC', porcentajeObjetivo: 100, fechaPlanificada: '2026-12-15', cumplido: false },
    ],
  },
  {
    id: 'p-04',
    proyecto: 'PRY-01',
    codigo: 'PRY01-CIV-PL-019',
    titulo: 'Planos de armado muros tanque de contacto',
    disciplina: 'CIV',
    origen: 'feed',
    estadoDocumental: 'Emitido IFR',
    ultimaEmision: '2026-12-01',
    ultimoDictamen: 'En revisión por cliente',
    porcentajeDocumental: 80,
    porcentajeManual: null,
    tieneLineaBase: true,
    horasPresupuestadas: 240,
    fechaCorteObjetivo: '2026-12-14',
    responsable: 'Ing. A. Paredes',
    revisionActual: 'Rev. B',
    hashSincronizacion: 'sha256:2a19c5f8',
    actualizadoEn: '2026-12-10T08:42:00',
    hitos: [
      { id: 'h-11', codigoHito: 'E02', etiqueta: 'Rev. interna', porcentajeObjetivo: 50, fechaPlanificada: '2026-11-12', cumplido: true, fechaReal: '2026-11-11' },
      { id: 'h-12', codigoHito: 'IFR', etiqueta: 'Emitido IFR', porcentajeObjetivo: 80, fechaPlanificada: '2026-12-02', cumplido: true, fechaReal: '2026-12-01' },
      { id: 'h-13', codigoHito: 'IFC', etiqueta: 'Emitido IFC', porcentajeObjetivo: 100, fechaPlanificada: '2026-12-14', cumplido: false },
    ],
  },
  {
    id: 'p-05',
    proyecto: 'PRY-01',
    codigo: 'PRY01-CIV-PL-024',
    titulo: 'Detalles de drenaje pluvial y vialidad interna',
    disciplina: 'CIV',
    origen: 'feed',
    estadoDocumental: 'Revisión interna (E02)',
    ultimaEmision: '—',
    ultimoDictamen: 'Pendiente emisión IFR',
    porcentajeDocumental: 50,
    porcentajeManual: null,
    tieneLineaBase: true,
    horasPresupuestadas: 150,
    fechaCorteObjetivo: '2026-12-02',
    responsable: 'Ing. R. Medina',
    revisionActual: 'Borrador',
    hashSincronizacion: 'sha256:5b41e09a',
    actualizadoEn: '2026-12-10T08:42:00',
    hitos: [
      { id: 'h-14', codigoHito: 'E02', etiqueta: 'Rev. interna', porcentajeObjetivo: 50, fechaPlanificada: '2026-11-18', cumplido: true, fechaReal: '2026-11-21' },
      { id: 'h-15', codigoHito: 'IFR', etiqueta: 'Emitido IFR', porcentajeObjetivo: 80, fechaPlanificada: '2026-12-02', cumplido: false },
      { id: 'h-16', codigoHito: 'IFC', etiqueta: 'Emitido IFC', porcentajeObjetivo: 100, fechaPlanificada: '2026-12-22', cumplido: false },
    ],
  },
  {
    id: 'p-06',
    proyecto: 'PRY-01',
    codigo: 'PRY01-MEC-HD-007',
    titulo: 'Hojas de datos bombas centrífugas de retro-lavado',
    disciplina: 'MEC',
    origen: 'feed',
    estadoDocumental: 'Emitido IFC',
    ultimaEmision: '2026-12-06',
    ultimoDictamen: 'Aprobado sin comentarios',
    porcentajeDocumental: 100,
    porcentajeManual: null,
    tieneLineaBase: true,
    horasPresupuestadas: 180,
    fechaCorteObjetivo: '2026-12-08',
    responsable: 'Ing. J. Castillo',
    revisionActual: 'Rev. 0',
    hashSincronizacion: 'sha256:1c74f3b2',
    actualizadoEn: '2026-12-10T08:42:00',
    hitos: [
      { id: 'h-17', codigoHito: 'E02', etiqueta: 'Rev. interna', porcentajeObjetivo: 50, fechaPlanificada: '2026-11-08', cumplido: true, fechaReal: '2026-11-06' },
      { id: 'h-18', codigoHito: 'IFR', etiqueta: 'Emitido IFR', porcentajeObjetivo: 80, fechaPlanificada: '2026-11-24', cumplido: true, fechaReal: '2026-11-22' },
      { id: 'h-19', codigoHito: 'IFC', etiqueta: 'Emitido IFC', porcentajeObjetivo: 100, fechaPlanificada: '2026-12-08', cumplido: true, fechaReal: '2026-12-06' },
    ],
  },
  {
    id: 'p-07',
    proyecto: 'PRY-01',
    codigo: 'PRY01-MEC-ISO-015',
    titulo: 'Isométricos de tubería de acero inoxidable Ø16"',
    disciplina: 'MEC',
    origen: 'feed',
    estadoDocumental: 'En elaboración (E01)',
    ultimaEmision: '—',
    ultimoDictamen: 'Sin emisiones registradas',
    porcentajeDocumental: 0,
    porcentajeManual: null,
    tieneLineaBase: true,
    horasPresupuestadas: 280,
    fechaCorteObjetivo: '2026-11-18',
    responsable: 'Ing. J. Castillo',
    revisionActual: 'Borrador',
    hashSincronizacion: 'sha256:8e90d11c',
    actualizadoEn: '2026-12-10T08:42:00',
    hitos: [
      { id: 'h-20', codigoHito: 'E02', etiqueta: 'Rev. interna', porcentajeObjetivo: 50, fechaPlanificada: '2026-11-18', cumplido: false },
      { id: 'h-21', codigoHito: 'IFR', etiqueta: 'Emitido IFR', porcentajeObjetivo: 80, fechaPlanificada: '2026-12-05', cumplido: false },
      { id: 'h-22', codigoHito: 'IFC', etiqueta: 'Emitido IFC', porcentajeObjetivo: 100, fechaPlanificada: '2026-12-28', cumplido: false },
    ],
  },
  {
    id: 'p-08',
    proyecto: 'PRY-01',
    codigo: 'PRY01-ELE-UN-003',
    titulo: 'Diagrama unifilar general y estudio de cortocircuito',
    disciplina: 'ELE',
    origen: 'feed',
    estadoDocumental: 'Emitido IFR',
    ultimaEmision: '2026-11-29',
    ultimoDictamen: 'Aprobado con comentarios menores',
    porcentajeDocumental: 80,
    porcentajeManual: null,
    tieneLineaBase: true,
    horasPresupuestadas: 210,
    fechaCorteObjetivo: '2026-12-15',
    responsable: 'Ing. V. Suárez',
    revisionActual: 'Rev. B',
    hashSincronizacion: 'sha256:6a55f910',
    actualizadoEn: '2026-12-10T08:42:00',
    hitos: [
      { id: 'h-23', codigoHito: 'E02', etiqueta: 'Rev. interna', porcentajeObjetivo: 50, fechaPlanificada: '2026-11-14', cumplido: true, fechaReal: '2026-11-13' },
      { id: 'h-24', codigoHito: 'IFR', etiqueta: 'Emitido IFR', porcentajeObjetivo: 80, fechaPlanificada: '2026-11-30', cumplido: true, fechaReal: '2026-11-29' },
      { id: 'h-25', codigoHito: 'IFC', etiqueta: 'Emitido IFC', porcentajeObjetivo: 100, fechaPlanificada: '2026-12-15', cumplido: false },
    ],
  },
  {
    id: 'p-09',
    proyecto: 'PRY-01',
    codigo: 'PRY01-ELE-PL-011',
    titulo: 'Canalizaciones subterráneas y malla de puesta a tierra',
    disciplina: 'ELE',
    origen: 'feed',
    estadoDocumental: 'Revisión interna (E02)',
    ultimaEmision: '—',
    ultimoDictamen: 'Pendiente emisión IFR',
    porcentajeDocumental: 50,
    porcentajeManual: null,
    tieneLineaBase: true,
    horasPresupuestadas: 170,
    fechaCorteObjetivo: '2026-12-12',
    responsable: 'Ing. V. Suárez',
    revisionActual: 'Borrador',
    hashSincronizacion: 'sha256:3f01a8d4',
    actualizadoEn: '2026-12-10T08:42:00',
    hitos: [
      { id: 'h-26', codigoHito: 'E02', etiqueta: 'Rev. interna', porcentajeObjetivo: 50, fechaPlanificada: '2026-11-25', cumplido: true, fechaReal: '2026-11-24' },
      { id: 'h-27', codigoHito: 'IFR', etiqueta: 'Emitido IFR', porcentajeObjetivo: 80, fechaPlanificada: '2026-12-12', cumplido: false },
      { id: 'h-28', codigoHito: 'IFC', etiqueta: 'Emitido IFC', porcentajeObjetivo: 100, fechaPlanificada: '2026-12-26', cumplido: false },
    ],
  },
  {
    id: 'p-10',
    proyecto: 'PRY-01',
    codigo: 'PRY01-INS-ARQ-002',
    titulo: 'Arquitectura de control SCADA y red Profinet',
    disciplina: 'INS',
    origen: 'feed',
    estadoDocumental: 'Emitido IFC',
    ultimaEmision: '2026-12-08',
    ultimoDictamen: 'Aprobado sin comentarios',
    porcentajeDocumental: 100,
    porcentajeManual: null,
    tieneLineaBase: true,
    horasPresupuestadas: 160,
    fechaCorteObjetivo: '2026-12-09',
    responsable: 'Ing. D. Gómez',
    revisionActual: 'Rev. 0',
    hashSincronizacion: 'sha256:0c27e6a9',
    actualizadoEn: '2026-12-10T08:42:00',
    hitos: [
      { id: 'h-29', codigoHito: 'E02', etiqueta: 'Rev. interna', porcentajeObjetivo: 50, fechaPlanificada: '2026-11-10', cumplido: true, fechaReal: '2026-11-09' },
      { id: 'h-30', codigoHito: 'IFR', etiqueta: 'Emitido IFR', porcentajeObjetivo: 80, fechaPlanificada: '2026-11-24', cumplido: true, fechaReal: '2026-11-23' },
      { id: 'h-31', codigoHito: 'IFC', etiqueta: 'Emitido IFC', porcentajeObjetivo: 100, fechaPlanificada: '2026-12-09', cumplido: true, fechaReal: '2026-12-08' },
    ],
  },
  {
    id: 'p-11',
    proyecto: 'PRY-01',
    codigo: 'PRY01-INS-LAZ-009',
    titulo: 'Diagramas de lazo instrumentación de turbidez y pH',
    disciplina: 'INS',
    origen: 'manual',
    estadoDocumental: 'Revisión interna (E02)',
    ultimaEmision: '—',
    ultimoDictamen: 'Registro manual D-24',
    porcentajeDocumental: 50,
    porcentajeManual: 65,
    tieneLineaBase: true,
    horasPresupuestadas: 160,
    fechaCorteObjetivo: '2026-12-06',
    responsable: 'Ing. D. Gómez',
    revisionActual: 'Manual',
    hashSincronizacion: 'manual-d24',
    actualizadoEn: '2026-12-10T09:15:00',
    hitos: [
      { id: 'h-32', codigoHito: 'E02', etiqueta: 'Rev. interna', porcentajeObjetivo: 50, fechaPlanificada: '2026-11-20', cumplido: true, fechaReal: '2026-11-19' },
      { id: 'h-33', codigoHito: 'IFR', etiqueta: 'Emitido IFR', porcentajeObjetivo: 80, fechaPlanificada: '2026-12-06', cumplido: false },
      { id: 'h-34', codigoHito: 'IFC', etiqueta: 'Emitido IFC', porcentajeObjetivo: 100, fechaPlanificada: '2026-12-21', cumplido: false },
    ],
  },
  {
    id: 'p-12',
    proyecto: 'PRY-01',
    codigo: 'PRY01-PRO-ESP-018',
    titulo: 'Especificación técnica membranas de ultrafiltración (Adenda)',
    disciplina: 'PRO',
    origen: 'feed',
    estadoDocumental: 'En elaboración (E01)',
    ultimaEmision: '—',
    ultimoDictamen: 'Recibido desde Control de Documentos hoy',
    porcentajeDocumental: 0,
    porcentajeManual: null,
    tieneLineaBase: false,
    horasPresupuestadas: null,
    fechaCorteObjetivo: null,
    responsable: 'Ing. L. Navarro',
    revisionActual: 'Nuevo',
    hashSincronizacion: 'sha256:aa81c2e7',
    actualizadoEn: '2026-12-10T08:42:00',
    hitos: [],
  },
  {
    id: 'p-13',
    proyecto: 'PRY-01',
    codigo: 'PRY01-ELE-ESP-014',
    titulo: 'Especificación variadores de frecuencia baja tensión',
    disciplina: 'ELE',
    origen: 'feed',
    estadoDocumental: 'Revisión interna (E02)',
    ultimaEmision: '—',
    ultimoDictamen: 'Falta asignar horas y fechas en Línea base',
    porcentajeDocumental: 50,
    porcentajeManual: null,
    tieneLineaBase: false,
    horasPresupuestadas: null,
    fechaCorteObjetivo: null,
    responsable: 'Ing. V. Suárez',
    revisionActual: 'Borrador',
    hashSincronizacion: 'sha256:bb29f03a',
    actualizadoEn: '2026-12-10T08:42:00',
    hitos: [],
  },
  {
    id: 'p-14',
    proyecto: 'PRY-01',
    codigo: 'PRY01-MEC-ESP-021',
    titulo: 'Criterios de selección puente grúa sala de sopladores',
    disciplina: 'MEC',
    origen: 'manual',
    estadoDocumental: 'Pendiente',
    ultimaEmision: '—',
    ultimoDictamen: 'Alta manual pendiente de programar',
    porcentajeDocumental: 0,
    porcentajeManual: 20,
    tieneLineaBase: false,
    horasPresupuestadas: null,
    fechaCorteObjetivo: null,
    responsable: 'Ing. J. Castillo',
    revisionActual: 'Manual',
    hashSincronizacion: 'manual-d24',
    actualizadoEn: '2026-12-10T09:10:00',
    hitos: [],
  },
  // Proyecto PRY-02
  {
    id: 'p-201',
    proyecto: 'PRY-02',
    codigo: 'PRY02-ELE-UN-001',
    titulo: 'Unifilar principal barras 115 kV / 34.5 kV',
    disciplina: 'ELE',
    origen: 'feed',
    estadoDocumental: 'Emitido IFC',
    ultimaEmision: '2026-12-01',
    ultimoDictamen: 'Aprobado sin comentarios',
    porcentajeDocumental: 100,
    porcentajeManual: null,
    tieneLineaBase: true,
    horasPresupuestadas: 240,
    fechaCorteObjetivo: '2026-12-05',
    responsable: 'Ing. C. Silva',
    revisionActual: 'Rev. 0',
    hashSincronizacion: 'sha256:de1049ab',
    actualizadoEn: '2026-12-10T08:40:00',
    hitos: [
      { id: 'h-201', codigoHito: 'E02', etiqueta: 'Rev. interna', porcentajeObjetivo: 40, fechaPlanificada: '2026-11-10', cumplido: true, fechaReal: '2026-11-09' },
      { id: 'h-202', codigoHito: 'IFR', etiqueta: 'Emitido IFR', porcentajeObjetivo: 75, fechaPlanificada: '2026-11-22', cumplido: true, fechaReal: '2026-11-21' },
      { id: 'h-203', codigoHito: 'IFC', etiqueta: 'Emitido IFC', porcentajeObjetivo: 100, fechaPlanificada: '2026-12-05', cumplido: true, fechaReal: '2026-12-01' },
    ],
  },
  {
    id: 'p-202',
    proyecto: 'PRY-02',
    codigo: 'PRY02-CIV-CI-004',
    titulo: 'Cimentación transformador de potencia 40 MVA',
    disciplina: 'CIV',
    origen: 'feed',
    estadoDocumental: 'Emitido IFR',
    ultimaEmision: '2026-11-28',
    ultimoDictamen: 'En revisión por cliente',
    porcentajeDocumental: 75,
    porcentajeManual: null,
    tieneLineaBase: true,
    horasPresupuestadas: 260,
    fechaCorteObjetivo: '2026-12-14',
    responsable: 'Ing. P. Lara',
    revisionActual: 'Rev. A',
    hashSincronizacion: 'sha256:fa2091cc',
    actualizadoEn: '2026-12-10T08:40:00',
    hitos: [
      { id: 'h-204', codigoHito: 'E02', etiqueta: 'Rev. interna', porcentajeObjetivo: 40, fechaPlanificada: '2026-11-12', cumplido: true, fechaReal: '2026-11-12' },
      { id: 'h-205', codigoHito: 'IFR', etiqueta: 'Emitido IFR', porcentajeObjetivo: 75, fechaPlanificada: '2026-11-28', cumplido: true, fechaReal: '2026-11-28' },
      { id: 'h-206', codigoHito: 'IFC', etiqueta: 'Emitido IFC', porcentajeObjetivo: 100, fechaPlanificada: '2026-12-14', cumplido: false },
    ],
  },
  {
    id: 'p-203',
    proyecto: 'PRY-02',
    codigo: 'PRY02-INS-PR-007',
    titulo: 'Lógica de protecciones diferenciales y relés 87T',
    disciplina: 'INS',
    origen: 'feed',
    estadoDocumental: 'Revisión interna (E02)',
    ultimaEmision: '—',
    ultimoDictamen: 'Pendiente emisión IFR',
    porcentajeDocumental: 40,
    porcentajeManual: null,
    tieneLineaBase: true,
    horasPresupuestadas: 200,
    fechaCorteObjetivo: '2026-12-01',
    responsable: 'Ing. M. León',
    revisionActual: 'Borrador',
    hashSincronizacion: 'sha256:3190ef21',
    actualizadoEn: '2026-12-10T08:40:00',
    hitos: [
      { id: 'h-207', codigoHito: 'E02', etiqueta: 'Rev. interna', porcentajeObjetivo: 40, fechaPlanificada: '2026-11-18', cumplido: true, fechaReal: '2026-11-19' },
      { id: 'h-208', codigoHito: 'IFR', etiqueta: 'Emitido IFR', porcentajeObjetivo: 75, fechaPlanificada: '2026-12-01', cumplido: false },
      { id: 'h-209', codigoHito: 'IFC', etiqueta: 'Emitido IFC', porcentajeObjetivo: 100, fechaPlanificada: '2026-12-19', cumplido: false },
    ],
  },
  {
    id: 'p-204',
    proyecto: 'PRY-02',
    codigo: 'PRY02-ELE-AT-010',
    titulo: 'Estudio de apantallamiento contra descargas atmosféricas',
    disciplina: 'ELE',
    origen: 'feed',
    estadoDocumental: 'En elaboración (E01)',
    ultimaEmision: '—',
    ultimoDictamen: 'Sin línea base asignada',
    porcentajeDocumental: 0,
    porcentajeManual: null,
    tieneLineaBase: false,
    horasPresupuestadas: null,
    fechaCorteObjetivo: null,
    responsable: 'Ing. C. Silva',
    revisionActual: 'Nuevo',
    hashSincronizacion: 'sha256:77bc120e',
    actualizadoEn: '2026-12-10T08:40:00',
    hitos: [],
  },
]

export const ESTADOS_FEED_INICIALES: EstadoFeedEntidad[] = [
  {
    entidad: 'documentos.producto',
    etiqueta: 'Catálogo de productos / entregables',
    ultimoCursor: '2026-12-10T08:42:00 · seq #418',
    ultimaSincronizacion: '2026-12-10T08:42:15',
    registrosRecibidos: 16,
    estado: 'sincronizado',
    hashLote: 'sha256:e4f9...81b2',
  },
  {
    entidad: 'documentos.emitido',
    etiqueta: 'Emisiones formales (IFR / IFA / IFC)',
    ultimoCursor: '2026-12-10T08:42:00 · seq #192',
    ultimaSincronizacion: '2026-12-10T08:42:16',
    registrosRecibidos: 27,
    estado: 'sincronizado',
    hashLote: 'sha256:71c3...02aa',
  },
  {
    entidad: 'documentos.dictamen_registrado',
    etiqueta: 'Dictámenes y respuestas de revisión',
    ultimoCursor: '2026-12-10T08:42:00 · seq #149',
    ultimaSincronizacion: '2026-12-10T08:42:16',
    registrosRecibidos: 19,
    estado: 'sincronizado',
    hashLote: 'sha256:58d0...6f91',
  },
]

export const CORTES_INICIALES: CorteVerificadoDemo[] = [
  {
    id: 'corte-01',
    proyecto: 'PRY-01',
    fechaCorte: '2026-12-03',
    registradoEn: '2026-12-03T17:30:00',
    registradoPor: 'M. Rodríguez',
    avancePonderado: 64.2,
    avancePlanificado: 71.0,
    horasTotales: 2340,
    horasGanadas: 1502,
    productosSinLineaBase: 1,
    hashIntegridad: 'sha256:88f1c9a0e3d7...b194',
    nota: 'Corte semanal #08 aprobado en comité técnico.',
  },
]

export function diferenciaDias(fechaA: string, fechaB: string): number {
  const a = new Date(`${fechaA}T00:00:00`)
  const b = new Date(`${fechaB}T00:00:00`)
  return Math.round((a.getTime() - b.getTime()) / (1000 * 60 * 60 * 24))
}

export interface MetricaProducto {
  producto: ProductoDemo
  porcentajeReal: number
  porcentajePlanificado: number
  horasPresupuestadas: number
  horasGanadas: number
  horasPlanificadas: number
  diasAtraso: number
  diasParaProximoHito: number | null
  proximoHitoLabel: string
  proximoHitoFecha: string | null
  nivel: NivelAtraso
}

export function evaluarProducto(
  producto: ProductoDemo,
  modo: ModoFuente,
  fechaCorte: string,
): MetricaProducto {
  const porcentajeReal =
    modo === 'manual'
      ? (producto.porcentajeManual ?? producto.porcentajeDocumental)
      : modo === 'mixto'
        ? producto.origen === 'manual'
          ? (producto.porcentajeManual ?? producto.porcentajeDocumental)
          : producto.porcentajeDocumental
        : producto.porcentajeDocumental

  if (!producto.tieneLineaBase || !producto.horasPresupuestadas || producto.hitos.length === 0) {
    return {
      producto,
      porcentajeReal,
      porcentajePlanificado: 0,
      horasPresupuestadas: 0,
      horasGanadas: 0,
      horasPlanificadas: 0,
      diasAtraso: 0,
      diasParaProximoHito: null,
      proximoHitoLabel: 'Sin programar',
      proximoHitoFecha: null,
      nivel: 'sin_linea_base',
    }
  }

  const horas = producto.horasPresupuestadas
  const ordenados = [...producto.hitos].sort((a, b) =>
    a.fechaPlanificada.localeCompare(b.fechaPlanificada),
  )

  let porcentajePlanificado = 0
  for (const h of ordenados) {
    if (h.fechaPlanificada <= fechaCorte) {
      porcentajePlanificado = Math.max(porcentajePlanificado, h.porcentajeObjetivo)
    }
  }

  // Hitos vencidos cuyo objetivo supera el % real actual
  const hitosVencidosNoCumplidos = ordenados.filter(
    (h) => h.fechaPlanificada < fechaCorte && porcentajeReal < h.porcentajeObjetivo,
  )

  let diasAtraso = 0
  if (hitosVencidosNoCumplidos.length > 0) {
    diasAtraso = diferenciaDias(fechaCorte, hitosVencidosNoCumplidos[0].fechaPlanificada)
  }

  const pendienteSiguiente =
    ordenados.find((h) => porcentajeReal < h.porcentajeObjetivo) ?? ordenados[ordenados.length - 1]
  const diasParaProximoHito = pendienteSiguiente
    ? diferenciaDias(pendienteSiguiente.fechaPlanificada, fechaCorte)
    : null

  let nivel: NivelAtraso = 'al_dia'
  if (diasAtraso > 14) {
    nivel = 'critico'
  } else if (diasAtraso > 0) {
    nivel = 'atrasado'
  } else if (
    diasParaProximoHito !== null &&
    diasParaProximoHito >= 0 &&
    diasParaProximoHito <= 7 &&
    porcentajeReal < 100
  ) {
    nivel = 'por_vencer'
  }

  return {
    producto,
    porcentajeReal,
    porcentajePlanificado,
    horasPresupuestadas: horas,
    horasGanadas: Math.round((horas * porcentajeReal) / 100),
    horasPlanificadas: Math.round((horas * porcentajePlanificado) / 100),
    diasAtraso,
    diasParaProximoHito,
    proximoHitoLabel:
      porcentajeReal >= 100
        ? 'Completado (IFC)'
        : `${pendienteSiguiente.codigoHito} (${pendienteSiguiente.porcentajeObjetivo}%)`,
    proximoHitoFecha: pendienteSiguiente ? pendienteSiguiente.fechaPlanificada : null,
    nivel,
  }
}

export interface ResumenDisciplina {
  disciplina: DisciplinaCodigo
  nombre: string
  color: string
  totalProductos: number
  tareasRealizadas?: number
  conLineaBase: number
  horasPresupuestadas: number
  horasGanadas: number
  horasPlanificadas: number
  avanceReal: number
  avancePlanificado: number
  atrasados: number
  criticos: number
}

export interface ResumenDashboard {
  totalProductos: number
  tareasRealizadas?: number
  conLineaBase: number
  sinLineaBase: number
  completitudPct: number
  horasTotales: number
  horasGanadas: number
  horasPlanificadas: number
  avanceRealPonderado: number
  avancePlanificadoPonderado: number
  desviacionPuntos: number
  conteoNivel: Record<NivelAtraso, number>
  semaforo: 'verde' | 'ambar' | 'rojo'
  semaforoTexto: string
  porDisciplina: ResumenDisciplina[]
}

export function calcularResumenDashboard(
  metricas: MetricaProducto[],
): ResumenDashboard {
  const conLB = metricas.filter((m) => m.nivel !== 'sin_linea_base')
  const sinLB = metricas.filter((m) => m.nivel === 'sin_linea_base')

  const horasTotales = conLB.reduce((acc, m) => acc + m.horasPresupuestadas, 0)
  const horasGanadas = conLB.reduce((acc, m) => acc + m.horasGanadas, 0)
  const horasPlanificadas = conLB.reduce((acc, m) => acc + m.horasPlanificadas, 0)

  const avanceRealPonderado = horasTotales > 0 ? (horasGanadas / horasTotales) * 100 : 0
  const avancePlanificadoPonderado =
    horasTotales > 0 ? (horasPlanificadas / horasTotales) * 100 : 0
  const desviacionPuntos = avanceRealPonderado - avancePlanificadoPonderado

  const conteoNivel: Record<NivelAtraso, number> = {
    al_dia: 0,
    por_vencer: 0,
    atrasado: 0,
    critico: 0,
    sin_linea_base: 0,
  }
  for (const m of metricas) {
    conteoNivel[m.nivel] += 1
  }

  const completitudPct =
    metricas.length > 0 ? (conLB.length / metricas.length) * 100 : 100

  let semaforo: 'verde' | 'ambar' | 'rojo' = 'verde'
  let semaforoTexto = 'En plazo · Avance acorde a la línea base vigente'
  if (conteoNivel.critico >= 2 || desviacionPuntos <= -10) {
    semaforo = 'rojo'
    semaforoTexto = `Atención crítica · ${conteoNivel.critico} entregables >14 días de atraso`
  } else if (
    conteoNivel.critico > 0 ||
    conteoNivel.atrasado > 0 ||
    desviacionPuntos < -3 ||
    sinLB.length > 0
  ) {
    semaforo = 'ambar'
    semaforoTexto = `Desvío moderado · ${conteoNivel.atrasado + conteoNivel.critico} atrasados y ${sinLB.length} sin línea base`
  }

  const codigos = Object.keys(DISCIPLINAS) as DisciplinaCodigo[]
  const porDisciplina: ResumenDisciplina[] = codigos
    .map((cod) => {
      const items = metricas.filter((m) => m.producto.disciplina === cod)
      const itemsLB = items.filter((m) => m.nivel !== 'sin_linea_base')
      const hTot = itemsLB.reduce((a, b) => a + b.horasPresupuestadas, 0)
      const hGan = itemsLB.reduce((a, b) => a + b.horasGanadas, 0)
      const hPlan = itemsLB.reduce((a, b) => a + b.horasPlanificadas, 0)
      const tareasRealizadas = items.filter((m) => m.porcentajeReal >= 100).length
      return {
        disciplina: cod,
        nombre: DISCIPLINAS[cod].nombre,
        color: DISCIPLINAS[cod].color,
        totalProductos: items.length,
        tareasRealizadas,
        conLineaBase: itemsLB.length,
        horasPresupuestadas: hTot,
        horasGanadas: hGan,
        horasPlanificadas: hPlan,
        avanceReal: items.length > 0 ? (tareasRealizadas / items.length) * 100 : 0,
        avancePlanificado: hTot > 0 ? (hPlan / hTot) * 100 : 0,
        atrasados: items.filter((m) => m.nivel === 'atrasado').length,
        criticos: items.filter((m) => m.nivel === 'critico').length,
      }
    })
    .filter((d) => d.totalProductos > 0)

  return {
    totalProductos: metricas.length,
    conLineaBase: conLB.length,
    sinLineaBase: sinLB.length,
    completitudPct,
    horasTotales,
    horasGanadas,
    horasPlanificadas,
    avanceRealPonderado,
    avancePlanificadoPonderado,
    desviacionPuntos,
    conteoNivel,
    semaforo,
    semaforoTexto,
    porDisciplina,
  }
}
