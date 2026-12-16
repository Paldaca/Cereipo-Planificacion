import { useEffect, useMemo, useRef, useState } from 'react'

import {
  obtenerDashboardProyectoApi,
  sincronizarFuenteDocumentalApi,
  type DashboardRespuestaApi,
} from '../api/controlAvance'
import {
  calcularResumenDashboard,
  DISCIPLINAS,
  evaluarProducto,
  type CorteVerificadoDemo,
  type DisciplinaCodigo,
  type EstadoDocumental,
  type MetricaProducto,
  type ModoFuente,
  type NivelAtraso,
  type OrigenProducto,
  type ProductoDemo,
  type ProyectoDemoInfo,
  type RolDemo,
  type VersionLineaBaseDemo,
} from '../datosDemo'
import {
  IconCalendar,
  IconClose,
  IconRefresh,
} from '../components/Iconos'

interface Props {
  proyecto: ProyectoDemoInfo
  proyectos?: ProyectoDemoInfo[]
  alCambiarProyecto?: (codigo: string) => void
  productos: ProductoDemo[]
  versiones: VersionLineaBaseDemo[]
  cortes?: CorteVerificadoDemo[]
  modoFuente: ModoFuente
  rolDemo?: RolDemo
  alSincronizarDemo: () => void
  alRegistrarCorte?: (corte: CorteVerificadoDemo) => void
  alIrALineaBase?: (codigoProducto?: string) => void
  alIrAFuenteDocumental?: () => void
}

type ColumnaOrden =
  | 'codigo'
  | 'titulo'
  | 'disciplina'
  | 'hito'
  | 'atraso'

const NIVEL_ETIQUETA: Record<NivelAtraso, { texto: string; clase: string }> = {
  al_dia: { texto: 'En plazo', clase: 'badge-ok' },
  por_vencer: { texto: 'Por vencer (<=7d)', clase: 'badge-warn' },
  atrasado: { texto: 'Atrasado (1-14d)', clase: 'badge-warn' },
  critico: { texto: 'Crítico (>14d)', clase: 'badge-danger' },
  sin_linea_base: { texto: 'Sin línea base', clase: 'badge-slate' },
}

export default function DashboardPage({
  proyecto,
  proyectos,
  alCambiarProyecto,
  productos,
  versiones,
  modoFuente,
  alSincronizarDemo,
}: Props) {
  const [selectorProyectoAbierto, setSelectorProyectoAbierto] = useState(false)
  const [busquedaProyecto, setBusquedaProyecto] = useState('')
  const selectorProyectoRef = useRef<HTMLDivElement>(null)
  const [filtroDisciplina, setFiltroDisciplina] = useState<'TODAS' | DisciplinaCodigo>('TODAS')
  const [filtroNivel, setFiltroNivel] = useState<'TODOS' | NivelAtraso | 'ATRASADOS_ALL'>('TODOS')
  const [filtroOrigen, setFiltroOrigen] = useState<'TODOS' | OrigenProducto>('TODOS')
  const [busqueda, setBusqueda] = useState('')
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState('')
  const [drawerCalendarioAbierto, setDrawerCalendarioAbierto] = useState(false)
  const [ordenColumna, setOrdenColumna] = useState<ColumnaOrden>('atraso')
  const [ordenAsc, setOrdenAsc] = useState(false)
  const [sincronizando, setSincronizando] = useState(false)
  const [datosApi, setDatosApi] = useState<DashboardRespuestaApi | null>(null)

  useEffect(() => {
    if (!selectorProyectoAbierto) return
    const alClickFuera = (e: MouseEvent) => {
      if (
        selectorProyectoRef.current &&
        !selectorProyectoRef.current.contains(e.target as Node)
      ) {
        setSelectorProyectoAbierto(false)
      }
    }
    document.addEventListener('mousedown', alClickFuera)
    return () => document.removeEventListener('mousedown', alClickFuera)
  }, [selectorProyectoAbierto])

  const listaProyectos = useMemo(
    () => (proyectos && proyectos.length > 0 ? proyectos : [proyecto]),
    [proyectos, proyecto],
  )

  const proyectosFiltrados = useMemo(() => {
    const q = busquedaProyecto.trim().toLowerCase()
    if (!q) return listaProyectos
    return listaProyectos.filter(
      (p) =>
        p.codigo.toLowerCase().includes(q) || p.nombre.toLowerCase().includes(q),
    )
  }, [listaProyectos, busquedaProyecto])

  useEffect(() => {
    let activo = true
    obtenerDashboardProyectoApi(proyecto.codigo).then((resp) => {
      if (activo && resp && resp.productos.length > 0) {
        setDatosApi(resp)
      }
    })
    return () => {
      activo = false
    }
  }, [proyecto.codigo])

  const versionVigente = useMemo(
    () =>
      versiones.find((v) => v.proyecto === proyecto.codigo && v.estado === 'vigente') ??
      versiones.find((v) => v.proyecto === proyecto.codigo),
    [versiones, proyecto.codigo],
  )

  const metricasProyecto: MetricaProducto[] = useMemo(() => {
    if (!datosApi) {
      return productos.map((p) => evaluarProducto(p, modoFuente, proyecto.fechaCorte))
    }
    return datosApi.productos.map((p) => ({
      producto: {
        id: p.id,
        proyecto: datosApi.proyecto_codigo,
        codigo: p.codigo,
        titulo: p.titulo,
        disciplina: (p.disciplina_codigo in DISCIPLINAS
          ? p.disciplina_codigo
          : 'PRO') as DisciplinaCodigo,
        origen: p.origen,
        responsable: '',
        estadoDocumental: p.estado_documental_label as EstadoDocumental,
        revisionActual: p.revision_actual || '0',
        ultimaEmision: p.ultima_emision_fecha ?? '',
        fechaCorteObjetivo: datosApi.fecha_corte,
        ultimoDictamen: '',
        hashSincronizacion: '',
        actualizadoEn: datosApi.fecha_corte,
        porcentajeDocumental: p.porcentaje_real,
        porcentajeManual: p.origen === 'manual' ? p.porcentaje_real : null,
        tieneLineaBase: p.tiene_linea_base,
        horasPresupuestadas: p.horas_presupuestadas,
        hitos: [],
      },
      horasPresupuestadas: p.horas_presupuestadas,
      porcentajeReal: p.porcentaje_real,
      porcentajePlanificado: p.porcentaje_planificado,
      horasGanadas: p.horas_ganadas,
      horasPlanificadas: p.horas_planificadas,
      proximoHitoLabel: p.proximo_hito_label,
      proximoHitoFecha: p.proximo_hito_fecha,
      diasAtraso: p.dias_atraso,
      diasParaProximoHito: null,
      nivel: p.nivel,
    }))
  }, [datosApi, productos, modoFuente, proyecto.fechaCorte])

  const resumen = useMemo(() => {
    if (!datosApi) {
      return calcularResumenDashboard(metricasProyecto)
    }
    const r = datosApi.resumen
    return {
      avanceRealPonderado: r.avance_real_ponderado,
      avancePlanificadoPonderado: r.avance_planificado_ponderado,
      horasTotales: r.horas_totales,
      horasGanadas: r.horas_ganadas,
      sinLineaBase: r.sin_linea_base,
      completitudPct: r.completitud_pct,
      conteoNivel: r.conteo_nivel,
      porDisciplina: r.por_disciplina.map((d) => {
        const meta = DISCIPLINAS[d.disciplina as DisciplinaCodigo]
        return {
          disciplina: d.disciplina as DisciplinaCodigo,
          nombre: meta?.nombre ?? d.disciplina,
          color: meta?.color ?? 'var(--brand-purple)',
          totalProductos: d.total_productos,
          tareasRealizadas: d.tareas_realizadas ?? 0,
          conLineaBase: d.con_linea_base,
          horasPresupuestadas: d.horas_presupuestadas,
          horasGanadas: d.horas_ganadas,
          avanceReal: d.avance_real,
          avancePlanificado: d.avance_planificado,
          atrasados: d.atrasados,
          criticos: d.criticos,
        }
      }),
      semaforo: r.semaforo,
      semaforoTexto: r.semaforo_texto,
    }
  }, [datosApi, metricasProyecto])

  const metricasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    const lista = metricasProyecto.filter((m) => {
      if (filtroDisciplina !== 'TODAS' && m.producto.disciplina !== filtroDisciplina) {
        return false
      }
      if (filtroNivel === 'ATRASADOS_ALL') {
        if (m.nivel !== 'atrasado' && m.nivel !== 'critico') return false
      } else if (filtroNivel !== 'TODOS' && m.nivel !== filtroNivel) {
        return false
      }
      if (filtroOrigen !== 'TODOS' && m.producto.origen !== filtroOrigen) {
        return false
      }
      if (fechaDesde || fechaHasta) {
        const fechaRef = m.proximoHitoFecha ?? m.producto.ultimaEmision
        if (!fechaRef) return false
        if (fechaDesde && fechaRef < fechaDesde) return false
        if (fechaHasta && fechaRef > fechaHasta) return false
      }
      if (q) {
        const hit =
          m.producto.codigo.toLowerCase().includes(q) ||
          m.producto.titulo.toLowerCase().includes(q) ||
          m.producto.responsable.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })

    const factor = ordenAsc ? 1 : -1
    const prioridadNivel: Record<NivelAtraso, number> = {
      critico: 4,
      atrasado: 3,
      por_vencer: 2,
      sin_linea_base: 1,
      al_dia: 0,
    }

    return [...lista].sort((a, b) => {
      switch (ordenColumna) {
        case 'codigo':
          return a.producto.codigo.localeCompare(b.producto.codigo) * factor
        case 'titulo':
          return a.producto.titulo.localeCompare(b.producto.titulo) * factor
        case 'disciplina':
          return a.producto.disciplina.localeCompare(b.producto.disciplina) * factor
        case 'hito':
          return (
            (a.proximoHitoFecha ?? '9999-12-31').localeCompare(
              b.proximoHitoFecha ?? '9999-12-31',
            ) * factor
          )
        case 'atraso': {
          const diffDias = a.diasAtraso - b.diasAtraso
          if (diffDias !== 0) return diffDias * factor
          return (prioridadNivel[a.nivel] - prioridadNivel[b.nivel]) * factor
        }
      }
    })
  }, [
    metricasProyecto,
    filtroDisciplina,
    filtroNivel,
    filtroOrigen,
    busqueda,
    fechaDesde,
    fechaHasta,
    ordenColumna,
    ordenAsc,
  ])

  function cambiarOrden(col: ColumnaOrden) {
    if (ordenColumna === col) {
      setOrdenAsc((prev) => !prev)
    } else {
      setOrdenColumna(col)
      setOrdenAsc(col === 'codigo' || col === 'titulo')
    }
  }

  function indicadorOrden(col: ColumnaOrden) {
    if (ordenColumna !== col) return '↕'
    return ordenAsc ? '↑' : '↓'
  }

  async function ejecutarSincronizacion() {
    setSincronizando(true)
    const ok = await sincronizarFuenteDocumentalApi()
    if (ok) {
      const resp = await obtenerDashboardProyectoApi(proyecto.codigo)
      if (resp && resp.productos.length > 0) {
        setDatosApi(resp)
      }
      setSincronizando(false)
      return
    }
    setTimeout(() => {
      alSincronizarDemo()
      setSincronizando(false)
    }, 450)
  }

  const totalBarras = Math.max(metricasProyecto.length, 1)
  const hayFiltrosActivos =
    filtroDisciplina !== 'TODAS' ||
    filtroNivel !== 'TODOS' ||
    filtroOrigen !== 'TODOS' ||
    busqueda.trim() !== '' ||
    fechaDesde !== '' ||
    fechaHasta !== ''

  return (
    <main className="pagina">
      {/* Tarjeta del proyecto: título corto, ayuda (?) y semáforo con tooltip */}
      <section className="tarjeta card-proyecto" aria-label="Resumen del proyecto">
        <div className="card-proyecto-principal">
          <div className="proyecto-selector-wrap" ref={selectorProyectoRef}>
            <button
              type="button"
              className="proyecto-selector-btn"
              aria-expanded={selectorProyectoAbierto}
              aria-haspopup="listbox"
              onClick={() => setSelectorProyectoAbierto((prev) => !prev)}
            >
              <span className="card-proyecto-titulo">
                {proyecto.nombre.split('·')[0].trim()}
              </span>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{
                  color: 'var(--ink-500)',
                  transform: selectorProyectoAbierto ? 'rotate(180deg)' : undefined,
                  transition: 'transform 0.15s ease',
                }}
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>

            {selectorProyectoAbierto && (
              <div className="proyecto-dropdown" role="listbox" aria-label="Seleccionar proyecto">
                <input
                  type="search"
                  className="input-ctl proyecto-dropdown-search"
                  placeholder="Buscar proyecto…"
                  value={busquedaProyecto}
                  onChange={(e) => setBusquedaProyecto(e.target.value)}
                  autoFocus
                />
                <div className="proyecto-dropdown-list">
                  {proyectosFiltrados.length === 0 ? (
                    <div className="tenue" style={{ padding: '10px 12px', fontSize: 12.5 }}>
                      Sin coincidencias.
                    </div>
                  ) : (
                    proyectosFiltrados.map((p) => {
                      const activo = p.codigo === proyecto.codigo
                      return (
                        <button
                          key={p.codigo}
                          type="button"
                          role="option"
                          aria-selected={activo}
                          className={`proyecto-dropdown-item ${activo ? 'is-active' : ''}`}
                          onClick={() => {
                            setSelectorProyectoAbierto(false)
                            setBusquedaProyecto('')
                            alCambiarProyecto?.(p.codigo)
                          }}
                        >
                          <strong className="mono" style={{ fontSize: 12 }}>
                            {p.codigo}
                          </strong>
                          <span>{p.nombre.split('·')[0].trim()}</span>
                        </button>
                      )
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="ayuda-wrap">
            <button
              type="button"
              className="ayuda-btn"
              aria-label="Datos del proyecto (cliente, línea base y corte)"
            >
              ?
            </button>
            <div className="tooltip-panel" role="tooltip">
                <div>
                  Cliente: <strong>{proyecto.cliente}</strong>
                </div>
                <div>
                  Línea base vigente:{' '}
                  <strong>
                    {versionVigente
                      ? `${versionVigente.codigo} (${versionVigente.nombre})`
                      : 'Sin versión publicada'}
                  </strong>
                </div>
                <div>
                  Corte evaluado al: <strong className="mono">{proyecto.fechaCorte}</strong>
                </div>
              </div>
          </div>

          <span
            className={`semaforo-hover semaforo-${resumen.semaforo}`}
            tabIndex={0}
            data-tooltip={`${resumen.semaforoTexto} · Atrasados (1-14d): ${resumen.conteoNivel.atrasado} · Críticos (>14d): ${resumen.conteoNivel.critico}`}
          >
            <span className="dot-estado" />
            {resumen.semaforo === 'verde' ? 'En plazo' : resumen.semaforo === 'ambar' ? 'Alerta' : 'Crítico'}
          </span>
        </div>

        <div className="banner-acciones">
          <button
            type="button"
            className={`btn btn-sm ${fechaDesde || fechaHasta ? 'btn-soft' : ''}`}
            onClick={() => setDrawerCalendarioAbierto(true)}
          >
            <IconCalendar size={14} />
            {fechaDesde || fechaHasta
              ? `${fechaDesde || 'Siempre'} → ${fechaHasta || 'Hoy'}`
              : 'Calendario'}
          </button>

          <button
            type="button"
            className="btn btn-sm"
            onClick={ejecutarSincronizacion}
            disabled={sincronizando}
          >
            <IconRefresh size={14} />
            {sincronizando ? 'Sincronizando…' : 'Sincronizar'}
          </button>
        </div>
      </section>

      {/* Gráficos: Barras por Disciplina + Distribución */}
      <section className="charts-grid" aria-label="Visualización por disciplina y distribución">
        <article className="tarjeta">
          <div className="bar-list">
            {resumen.porDisciplina.map((d) => {
              const seleccionada = filtroDisciplina === d.disciplina
              const totalAtrasos = d.atrasados + d.criticos
              return (
                <div
                  key={d.disciplina}
                  role="button"
                  tabIndex={0}
                  className={`bar-row ${seleccionada ? 'is-selected' : ''}`}
                  onClick={() =>
                    setFiltroDisciplina(seleccionada ? 'TODAS' : d.disciplina)
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setFiltroDisciplina(seleccionada ? 'TODAS' : d.disciplina)
                    }
                  }}
                >
                  <div className="bar-row-info">
                    <strong className="mono" style={{ color: 'var(--ink-900)' }}>
                      {d.disciplina}
                    </strong>
                    <span className="bar-nombre">{d.nombre}</span>
                    {totalAtrasos > 0 && (
                      <span className={`badge ${d.criticos > 0 ? 'badge-danger' : 'badge-warn'}`}>
                        {totalAtrasos} atrasado{totalAtrasos > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>

                  <div className="bar-row-progress">
                    <div className="bar-track" aria-hidden="true">
                      <div
                        className="bar-fill-real"
                        style={{
                          width: `${Math.min(100, d.avanceReal)}%`,
                          background: 'var(--brand-blue)',
                        }}
                      />
                    </div>
                    <strong className="num-tab bar-pct">{d.avanceReal.toFixed(1)}%</strong>
                  </div>

                  <div className="bar-tooltip" role="tooltip">
                    <strong>{d.tareasRealizadas ?? 0}/{d.totalProductos}</strong> tareas realizadas
                  </div>
                </div>
              )
            })}
          </div>
        </article>

        <article className="tarjeta">
          <div className="dist-stack" aria-label="Barra apilada de distribución">
            {(
              [
                ['al_dia', '#4DC58D'],
                ['por_vencer', '#E09F3E'],
                ['atrasado', '#F59E0B'],
                ['critico', '#D14343'],
                ['sin_linea_base', '#94A3B8'],
              ] as Array<[NivelAtraso, string]>
            ).map(([nivel, color]) => {
              const cant = resumen.conteoNivel[nivel]
              if (cant === 0) return null
              return (
                <div
                  key={nivel}
                  style={{
                    width: `${(cant / totalBarras) * 100}%`,
                    background: color,
                  }}
                  title={`${NIVEL_ETIQUETA[nivel].texto}: ${cant}`}
                />
              )
            })}
          </div>

          <div className="dist-legend">
            {(
              [
                ['al_dia', '#4DC58D'],
                ['por_vencer', '#E09F3E'],
                ['atrasado', '#F59E0B'],
                ['critico', '#D14343'],
                ['sin_linea_base', '#94A3B8'],
              ] as Array<[NivelAtraso, string]>
            ).map(([nivel, color]) => (
              <button
                key={nivel}
                type="button"
                className="dist-item"
                style={{
                  cursor: 'pointer',
                  borderColor:
                    filtroNivel === nivel ? 'var(--accent-500)' : 'var(--line)',
                  background:
                    filtroNivel === nivel ? 'var(--accent-50)' : 'var(--surface-2)',
                }}
                onClick={() =>
                  setFiltroNivel(filtroNivel === nivel ? 'TODOS' : nivel)
                }
              >
                <span className="dist-item-left">
                  <span className="swatch" style={{ background: color }} />
                  <span>{NIVEL_ETIQUETA[nivel].texto}</span>
                </span>
                <strong className="num-tab">{resumen.conteoNivel[nivel]}</strong>
              </button>
            ))}
          </div>
        </article>
      </section>

      {/* Filtros */}
      <section className="filtros-bar" aria-label="Filtros del dashboard">
        <div className="filtro-grupo is-search">
          <label htmlFor="dash-search" className="filtro-label">
            Buscar producto
          </label>
          <input
            id="dash-search"
            type="search"
            className="input-ctl"
            placeholder="Código o título…"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>

        <div className="filtro-grupo">
          <label htmlFor="dash-disc" className="filtro-label">
            Disciplina
          </label>
          <select
            id="dash-disc"
            className="input-ctl"
            value={filtroDisciplina}
            onChange={(e) =>
              setFiltroDisciplina(e.target.value as 'TODAS' | DisciplinaCodigo)
            }
          >
            <option value="TODAS">Todas las disciplinas</option>
            {(Object.keys(DISCIPLINAS) as DisciplinaCodigo[]).map((cod) => (
              <option key={cod} value={cod}>
                {cod} · {DISCIPLINAS[cod].nombre}
              </option>
            ))}
          </select>
        </div>

        <div className="filtro-grupo">
          <label htmlFor="dash-nivel" className="filtro-label">
            Nivel / Estado
          </label>
          <select
            id="dash-nivel"
            className="input-ctl"
            value={filtroNivel}
            onChange={(e) =>
              setFiltroNivel(
                e.target.value as 'TODOS' | NivelAtraso | 'ATRASADOS_ALL',
              )
            }
          >
            <option value="TODOS">Todos los estados</option>
            <option value="ATRASADOS_ALL">Todos los atrasados</option>
            <option value="critico">Crítico (&gt; 14 días)</option>
            <option value="atrasado">Atrasado (1-14 días)</option>
            <option value="por_vencer">Por vencer (&le; 7 días)</option>
            <option value="al_dia">En plazo / Emitido</option>
            <option value="sin_linea_base">Sin línea base</option>
          </select>
        </div>

        <div className="filtro-grupo">
          <label htmlFor="dash-origen" className="filtro-label">
            Origen del dato
          </label>
          <select
            id="dash-origen"
            className="input-ctl"
            value={filtroOrigen}
            onChange={(e) =>
              setFiltroOrigen(e.target.value as 'TODOS' | OrigenProducto)
            }
          >
            <option value="TODOS">Todos (Feed + Manual)</option>
            <option value="feed">Feed Control de Documentos</option>
            <option value="manual">Respaldo manual (D-24)</option>
          </select>
        </div>

        {hayFiltrosActivos && (
          <div style={{ alignSelf: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setFiltroDisciplina('TODAS')
                setFiltroNivel('TODOS')
                setFiltroOrigen('TODOS')
                setBusqueda('')
                setFechaDesde('')
                setFechaHasta('')
              }}
            >
              Limpiar filtros
            </button>
          </div>
        )}
      </section>

      {/* Tabla ordenable de productos */}
      <section className="tarjeta" aria-label="Tabla de productos del proyecto">
        <div className="card-head">
          <div>
            <h2 className="card-title">
              Productos ({metricasFiltradas.length} de {metricasProyecto.length})
            </h2>
            <p className="card-desc">
              Ordena por cualquier columna para revisar el estado de cada producto.
            </p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="tabla">
            <thead>
              <tr>
                <th>
                  <button type="button" className="sort-btn" onClick={() => cambiarOrden('codigo')}>
                    Código <span>{indicadorOrden('codigo')}</span>
                  </button>
                </th>
                <th>
                  <button type="button" className="sort-btn" onClick={() => cambiarOrden('titulo')}>
                    Producto <span>{indicadorOrden('titulo')}</span>
                  </button>
                </th>
                <th>
                  <button type="button" className="sort-btn" onClick={() => cambiarOrden('disciplina')}>
                    Disc. <span>{indicadorOrden('disciplina')}</span>
                  </button>
                </th>
                <th>
                  <button type="button" className="sort-btn" onClick={() => cambiarOrden('hito')}>
                    Fecha inicial <span>{indicadorOrden('hito')}</span>
                  </button>
                </th>
                <th>Revisión</th>
                <th>Estado documental</th>
                <th>
                  <button type="button" className="sort-btn" onClick={() => cambiarOrden('atraso')}>
                    Atraso / Nivel <span>{indicadorOrden('atraso')}</span>
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {metricasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 28 }} className="tenue">
                    Ningún producto coincide con los filtros actuales.
                  </td>
                </tr>
              ) : (
                metricasFiltradas.map((m) => (
                  <tr
                    key={m.producto.id}
                    className={m.nivel === 'sin_linea_base' ? 'is-sin-lb' : undefined}
                  >
                    <td className="mono" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                      {m.producto.codigo}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--ink-900)' }}>
                        {m.producto.titulo}
                      </div>
                      <div className="tenue" style={{ fontSize: 12 }}>
                        {m.producto.responsable} · {m.producto.revisionActual}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-slate">{m.producto.disciplina}</span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {m.proximoHitoFecha || m.producto.ultimaEmision ? (
                        <span className="mono" style={{ fontSize: 12.5 }}>
                          {m.proximoHitoFecha ?? m.producto.ultimaEmision}
                        </span>
                      ) : (
                        <span className="tenue">—</span>
                      )}
                    </td>
                    <td>
                      <span className="badge badge-slate mono">
                        {m.producto.revisionActual.replace(/^Rev\.\s*/i, '')}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          m.producto.estadoDocumental === 'Emitido IFC'
                            ? 'badge-ok'
                            : m.producto.estadoDocumental === 'Con observaciones'
                              ? 'badge-danger'
                              : m.producto.estadoDocumental.startsWith('Emitido')
                                ? 'badge-info'
                                : 'badge-slate'
                        }`}
                      >
                        {m.producto.estadoDocumental}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className={`badge ${NIVEL_ETIQUETA[m.nivel].clase}`}>
                          {m.diasAtraso > 0
                            ? `+${m.diasAtraso}d atraso`
                            : NIVEL_ETIQUETA[m.nivel].texto}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Drawer de Filtro por Calendario */}
      {drawerCalendarioAbierto && (
        <div
          className="overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-calendario-title"
          onClick={() => setDrawerCalendarioAbierto(false)}
        >
          <aside className="drawer" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div>
                <span className="badge badge-accent mono">{proyecto.codigo}</span>
                <h3 id="drawer-calendario-title" style={{ marginTop: 6 }}>
                  Filtro por rango de fechas
                </h3>
                <p className="card-desc">
                  Deja la fecha inicial vacía para incluir desde inicio de proyecto, o la final vacía para filtrar hasta hoy.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                aria-label="Cerrar calendario"
                onClick={() => setDrawerCalendarioAbierto(false)}
              >
                <IconClose />
              </button>
            </div>

            <div className="drawer-body">
              <div className="form-grid">
                <div className="form-field is-full">
                  <label htmlFor="filtro-fecha-desde">
                    Fecha inicial (opcional · vacío = inicio de proyecto)
                  </label>
                  <input
                    id="filtro-fecha-desde"
                    type="date"
                    className="input-ctl"
                    value={fechaDesde}
                    max={fechaHasta || undefined}
                    onChange={(e) => setFechaDesde(e.target.value)}
                  />
                </div>

                <div className="form-field is-full">
                  <label htmlFor="filtro-fecha-hasta">
                    Fecha final (opcional · vacío = hasta hoy)
                  </label>
                  <input
                    id="filtro-fecha-hasta"
                    type="date"
                    className="input-ctl"
                    value={fechaHasta}
                    min={fechaDesde || undefined}
                    onChange={(e) => setFechaHasta(e.target.value)}
                  />
                </div>
              </div>

              <div className="aviso-box" style={{ marginTop: 16 }}>
                Rango activo:{' '}
                <strong className="mono">
                  {fechaDesde || 'Siempre'} → {fechaHasta || 'Hoy'}
                </strong>
              </div>
            </div>

            <div className="drawer-foot">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setFechaDesde('')
                  setFechaHasta('')
                }}
              >
                Limpiar rango
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setDrawerCalendarioAbierto(false)}
              >
                Aplicar
              </button>
            </div>
          </aside>
        </div>
      )}

    </main>
  )
}
