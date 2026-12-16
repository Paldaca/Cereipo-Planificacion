export interface DashboardProductoApi {
  id: string
  codigo: string
  titulo: string
  disciplina_codigo: string
  revision_actual: string
  estado_documental: string
  estado_documental_label: string
  origen: 'feed' | 'manual'
  ultima_emision_fecha: string | null
  tiene_linea_base: boolean
  horas_presupuestadas: number
  horas_ganadas: number
  horas_planificadas: number
  porcentaje_real: number
  porcentaje_planificado: number
  proximo_hito_label: string
  proximo_hito_fecha: string | null
  dias_atraso: number
  nivel: 'al_dia' | 'por_vencer' | 'atrasado' | 'critico' | 'sin_linea_base'
}

export interface DashboardDisciplinaApi {
  disciplina: string
  total_productos: number
  tareas_totales?: number
  tareas_realizadas?: number
  con_linea_base: number
  horas_presupuestadas: number
  horas_ganadas: number
  horas_planificadas: number
  atrasados: number
  criticos: number
  avance_real: number
  avance_planificado: number
}

export interface DashboardRespuestaApi {
  proyecto_codigo: string
  fecha_corte: string
  modo_operacion: 'documental' | 'mixto' | 'manual'
  version_linea_base: {
    id: number
    codigo: string
    nombre: string
    estado: string
  } | null
  productos: DashboardProductoApi[]
  resumen: {
    total_productos: number
    avance_real_ponderado: number
    avance_planificado_ponderado: number
    horas_totales: number
    horas_ganadas: number
    sin_linea_base: number
    completitud_pct: number
    conteo_nivel: Record<'al_dia' | 'por_vencer' | 'atrasado' | 'critico' | 'sin_linea_base', number>
    por_disciplina: DashboardDisciplinaApi[]
    semaforo: 'verde' | 'ambar' | 'rojo'
    semaforo_texto: string
  }
}

export async function obtenerDashboardProyectoApi(
  proyectoCodigo: string,
): Promise<DashboardRespuestaApi | null> {
  try {
    const resp = await fetch(
      `/api/proyectos/${encodeURIComponent(proyectoCodigo)}/control-avance/dashboard/`,
      {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      },
    )
    if (!resp.ok) return null
    return (await resp.json()) as DashboardRespuestaApi
  } catch {
    return null
  }
}

export async function sincronizarFuenteDocumentalApi(): Promise<boolean> {
  try {
    const resp = await fetch('/api/fuente-documental/sincronizar/', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    })
    return resp.ok
  } catch {
    return false
  }
}
