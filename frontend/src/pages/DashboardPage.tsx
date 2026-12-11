import { useMemo, useState } from 'react'

import {
  calcularResumenDashboard,
  DISCIPLINAS,
  evaluarProducto,
  type CorteVerificadoDemo,
  type DisciplinaCodigo,
  type EstadoFeedEntidad,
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
  IconCheck,
  IconClose,
  IconRefresh,
  IconShieldCheck,
  IconSliders,
} from '../components/Iconos'

interface Props {
  proyecto: ProyectoDemoInfo
  productos: ProductoDemo[]
  versiones: VersionLineaBaseDemo[]
  estadosFeed: EstadoFeedEntidad[]
  cortes: CorteVerificadoDemo[]
  modoFuente: ModoFuente
  rolDemo: RolDemo
  ultimaSincronizacion: string
  alSincronizarDemo: () => void
  alRegistrarCorte: (corte: CorteVerificadoDemo) => void
  alIrALineaBase: (codigoProducto?: string) => void
  alIrAFuenteDocumental: () => void
}

type ColumnaOrden =
  | 'codigo'
  | 'titulo'
  | 'disciplina'
  | 'horas'
  | 'hito'
  | 'atraso'
  | 'avance'

const NIVEL_ETIQUETA: Record<NivelAtraso, { texto: string; clase: string }> = {
  al_dia: { texto: 'En plazo', clase: 'badge-ok' },
  por_vencer: { texto: 'Por vencer (<=7d)', clase: 'badge-warn' },
  atrasado: { texto: 'Atrasado (1-14d)', clase: 'badge-warn' },
  critico: { texto: 'Crítico (>14d)', clase: 'badge-danger' },
  sin_linea_base: { texto: 'Sin línea base', clase: 'badge-slate' },
}

export default function DashboardPage({
  proyecto,
  productos,
  versiones,
  estadosFeed,
  cortes,
  modoFuente,
  rolDemo,
  ultimaSincronizacion,
  alSincronizarDemo,
  alRegistrarCorte,
  alIrALineaBase,
  alIrAFuenteDocumental,
}: Props) {
  const [filtroDisciplina, setFiltroDisciplina] = useState<'TODAS' | DisciplinaCodigo>('TODAS')
  const [filtroNivel, setFiltroNivel] = useState<'TODOS' | NivelAtraso | 'ATRASADOS_ALL'>('TODOS')
  const [filtroOrigen, setFiltroOrigen] = useState<'TODOS' | OrigenProducto>('TODOS')
  const [busqueda, setBusqueda] = useState('')
  const [ordenColumna, setOrdenColumna] = useState<ColumnaOrden>('atraso')
  const [ordenAsc, setOrdenAsc] = useState(false)
  const [productoSeleccionadoId, setProductoSeleccionadoId] = useState<string | null>(null)
  const [modalCorteAbierto, setModalCorteAbierto] = useState(false)
  const [notaCorte, setNotaCorte] = useState('Corte semanal de avance físico ponderado.')
  const [sincronizando, setSincronizando] = useState(false)

  const versionVigente = useMemo(
    () =>
      versiones.find((v) => v.proyecto === proyecto.codigo && v.estado === 'vigente') ??
      versiones.find((v) => v.proyecto === proyecto.codigo),
    [versiones, proyecto.codigo],
  )

  const metricasProyecto = useMemo(
    () => productos.map((p) => evaluarProducto(p, modoFuente, proyecto.fechaCorte)),
    [productos, modoFuente, proyecto.fechaCorte],
  )

  const resumen = useMemo(
    () => calcularResumenDashboard(metricasProyecto),
    [metricasProyecto],
  )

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
        case 'horas':
          return (a.horasPresupuestadas - b.horasPresupuestadas) * factor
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
        case 'avance':
          return (a.porcentajeReal - b.porcentajeReal) * factor
      }
    })
  }, [
    metricasProyecto,
    filtroDisciplina,
    filtroNivel,
    filtroOrigen,
    busqueda,
    ordenColumna,
    ordenAsc,
  ])

  const productoSeleccionado = useMemo(
    () => metricasProyecto.find((m) => m.producto.id === productoSeleccionadoId) ?? null,
    [metricasProyecto, productoSeleccionadoId],
  )

  const ultimoCorte = cortes[0] ?? null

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

  function ejecutarSincronizacion() {
    setSincronizando(true)
    setTimeout(() => {
      alSincronizarDemo()
      setSincronizando(false)
    }, 450)
  }

  function confirmarRegistroCorte() {
    const ahora = new Date()
    const iso = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(
      ahora.getDate(),
    ).padStart(2, '0')}T${String(ahora.getHours()).padStart(2, '0')}:${String(
      ahora.getMinutes(),
    ).padStart(2, '0')}:00`

    alRegistrarCorte({
      id: `corte-${Date.now()}`,
      proyecto: proyecto.codigo,
      fechaCorte: proyecto.fechaCorte,
      registradoEn: iso,
      registradoPor:
        rolDemo === 'planificador' ? 'M. Rodríguez (Planificador)' : 'C. Ortega (Gerente)',
      avancePonderado: Number(resumen.avanceRealPonderado.toFixed(1)),
      avancePlanificado: Number(resumen.avancePlanificadoPonderado.toFixed(1)),
      horasTotales: resumen.horasTotales,
      horasGanadas: resumen.horasGanadas,
      productosSinLineaBase: resumen.sinLineaBase,
      hashIntegridad: `sha256:${Math.random().toString(16).slice(2, 10)}...${Math.random()
        .toString(16)
        .slice(2, 6)}`,
      nota: notaCorte.trim() || 'Corte verificado desde Dashboard F12.',
    })
    setModalCorteAbierto(false)
  }

  const totalBarras = Math.max(metricasProyecto.length, 1)
  const hayFiltrosActivos =
    filtroDisciplina !== 'TODAS' ||
    filtroNivel !== 'TODOS' ||
    filtroOrigen !== 'TODOS' ||
    busqueda.trim() !== ''

  return (
    <main className="pagina">
      {/* Cabecera */}
      <div className="page-header">
        <div>
          <h1>Control de Avance · {proyecto.nombre}</h1>
          <p className="page-subtitle">
            Cliente: <strong>{proyecto.cliente}</strong> · Línea base vigente:{' '}
            <strong>{versionVigente ? `${versionVigente.codigo} (${versionVigente.nombre})` : 'Sin versión publicada'}</strong>{' '}
            · Corte evaluado al <span className="mono">{proyecto.fechaCorte}</span>
          </p>
        </div>

        {/* Los botones de sincronización y corte viven ahora en el banner (línea del feed). */}
      </div>

      {/* Banner de Semáforo y Sincronización */}
      <section className="banner-corte" aria-label="Estado del proyecto y sincronización">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span className={`semaforo-banner semaforo-${resumen.semaforo}`}>
            <span className="dot-estado" />
            {resumen.semaforo === 'verde'
              ? 'SEMÁFORO VERDE'
              : resumen.semaforo === 'ambar'
                ? 'SEMÁFORO ÁMBAR'
                : 'SEMÁFORO ROJO'}
          </span>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-800)' }}>
            {resumen.semaforoTexto}
          </span>
        </div>

        <div className="banner-corte-meta">
          <span>
            Última sync feed: <strong className="mono">{ultimaSincronizacion.replace('T', ' ')}</strong>
          </span>
          <span>
            Entidades: <strong>{estadosFeed.length}/3 activas</strong>
          </span>
          <span>
            Último corte §9.1:{' '}
            <strong>
              {ultimoCorte
                ? `${ultimoCorte.fechaCorte} (${ultimoCorte.avancePonderado.toFixed(1)}%)`
                : 'Sin cortes registrados'}
            </strong>
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={alIrAFuenteDocumental}
          >
            Ver detalle feed / D-24
          </button>

          <span className="banner-acciones">
            <button
              type="button"
              className="btn btn-sm"
              onClick={ejecutarSincronizacion}
              disabled={sincronizando}
            >
              <IconRefresh size={14} />
              {sincronizando ? 'Sincronizando…' : 'Sincronizar'}
            </button>

            <button
              type="button"
              className="btn btn-sm btn-primary"
              title="Registrar corte verificado (§9.1)"
              onClick={() => setModalCorteAbierto(true)}
            >
              <IconShieldCheck size={14} />
              Registrar corte
            </button>
          </span>
        </div>
      </section>

      {/* 5 KPIs */}
      <section className="kpi-grid" aria-label="Indicadores principales">
        <article className="kpi-card is-highlight">
          <div className="kpi-label">
            <span>Avance ponderado (H/H)</span>
            <span className="badge badge-accent">
              {resumen.desviacionPuntos >= 0 ? '+' : ''}
              {resumen.desviacionPuntos.toFixed(1)} pts
            </span>
          </div>
          <div className="kpi-value">{resumen.avanceRealPonderado.toFixed(1)}%</div>
          <div className="kpi-foot">
            Planificado al corte: <strong className="num-tab">{resumen.avancePlanificadoPonderado.toFixed(1)}%</strong>
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-label">
            <span>Horas ganadas / Presupuesto</span>
          </div>
          <div className="kpi-value">
            {resumen.horasGanadas.toLocaleString('es-VE')} <span style={{ fontSize: 15, color: 'var(--ink-400)', fontWeight: 600 }}>H/H</span>
          </div>
          <div className="kpi-foot">
            Presupuesto base: <strong className="num-tab">{resumen.horasTotales.toLocaleString('es-VE')} H/H</strong>
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-label">
            <span>Entregables atrasados</span>
            {resumen.conteoNivel.critico > 0 && (
              <span className="badge badge-danger">{resumen.conteoNivel.critico} críticos</span>
            )}
          </div>
          <div className="kpi-value" style={{ color: resumen.conteoNivel.atrasado + resumen.conteoNivel.critico > 0 ? 'var(--danger-fg)' : 'var(--ok-fg)' }}>
            {resumen.conteoNivel.atrasado + resumen.conteoNivel.critico}
          </div>
          <div className="kpi-foot">
            {resumen.conteoNivel.atrasado} de 1-14d · {resumen.conteoNivel.critico} mayores a 14d
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-label">
            <span>Por vencer (&le; 7 días)</span>
          </div>
          <div className="kpi-value" style={{ color: resumen.conteoNivel.por_vencer > 0 ? 'var(--warn-fg)' : 'var(--ink-900)' }}>
            {resumen.conteoNivel.por_vencer}
          </div>
          <div className="kpi-foot">
            Al día / completados: <strong>{resumen.conteoNivel.al_dia}</strong>
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-label">
            <span>Sin línea base · Completitud</span>
          </div>
          <div className="kpi-value" style={{ color: resumen.sinLineaBase > 0 ? 'var(--warn-fg)' : 'var(--ok-fg)' }}>
            {resumen.sinLineaBase}
            <span style={{ fontSize: 15, color: 'var(--ink-400)', fontWeight: 600 }}>
              {' '}
              ({resumen.completitudPct.toFixed(0)}%)
            </span>
          </div>
          <div className="kpi-foot">
            {resumen.sinLineaBase > 0 ? (
              <button
                type="button"
                className="btn btn-sm btn-soft"
                onClick={() => alIrALineaBase()}
              >
                Completar {resumen.sinLineaBase} pendientes →
              </button>
            ) : (
              '100% de entregables programados'
            )}
          </div>
        </article>
      </section>

      {/* Filtros */}
      <section className="filtros-bar" aria-label="Filtros del dashboard">
        <div className="filtro-grupo is-search">
          <label htmlFor="dash-search" className="filtro-label">
            Buscar entregable
          </label>
          <input
            id="dash-search"
            type="search"
            className="input-ctl"
            placeholder="Código, título o responsable…"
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
              }}
            >
              Limpiar filtros
            </button>
          </div>
        )}
      </section>

      {/* Gráficos: Barras por Disciplina + Distribución */}
      <section className="charts-grid" aria-label="Visualización por disciplina y distribución">
        <article className="tarjeta">
          <div className="card-head">
            <div>
              <h2 className="card-title">Avance ponderado por disciplina</h2>
              <p className="card-desc">
                Haz clic en una disciplina para filtrar la tabla. La línea vertical indica el % planificado.
              </p>
            </div>
            <div className="legend-inline">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span className="swatch" style={{ background: 'var(--accent-500)' }} /> Real
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 2.5, height: 12, background: 'var(--ink-900)', display: 'inline-block' }} /> Plan
              </span>
            </div>
          </div>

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
                  <div className="bar-row-top">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <strong className="mono" style={{ color: 'var(--ink-900)' }}>
                        {d.disciplina}
                      </strong>
                      <span>{d.nombre}</span>
                      <span className="tenue">({d.conLineaBase}/{d.totalProductos} prod.)</span>
                      {totalAtrasos > 0 && (
                        <span className={`badge ${d.criticos > 0 ? 'badge-danger' : 'badge-warn'}`}>
                          {totalAtrasos} atrasado{totalAtrasos > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                    <div className="num-tab">
                      <strong>{d.avanceReal.toFixed(1)}%</strong>{' '}
                      <span className="tenue">
                        / plan {d.avancePlanificado.toFixed(1)}% · {d.horasGanadas}/{d.horasPresupuestadas} H/H
                      </span>
                    </div>
                  </div>
                  <div className="bar-track" aria-hidden="true">
                    <div
                      className="bar-fill-real"
                      style={{
                        width: `${Math.min(100, d.avanceReal)}%`,
                        background: d.color,
                      }}
                    />
                    <div
                      className="bar-marker-plan"
                      style={{ left: `${Math.min(99, d.avancePlanificado)}%` }}
                      title={`Planificado: ${d.avancePlanificado.toFixed(1)}%`}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </article>

        <article className="tarjeta">
          <div className="card-head">
            <div>
              <h2 className="card-title">Distribución por estado de cumplimiento</h2>
              <p className="card-desc">
                Conteo de entregables y cortes verificados (§9.1).
              </p>
            </div>
          </div>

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

          <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-700)', marginBottom: 8 }}>
              Historial reciente de cortes verificados (§9.1)
            </div>
            {cortes.length === 0 ? (
              <p className="tenue" style={{ margin: 0, fontSize: 12.5 }}>
                Aún no se han registrado cortes formales para este proyecto.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {cortes.slice(0, 3).map((c) => (
                  <div
                    key={c.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: 12,
                      padding: '6px 9px',
                      borderRadius: 'var(--r-sm)',
                      background: 'var(--surface-2)',
                      border: '1px solid var(--line)',
                    }}
                  >
                    <span>
                      <strong className="mono">{c.fechaCorte}</strong> · {c.registradoPor}
                    </span>
                    <span className="num-tab">
                      <strong>{c.avancePonderado.toFixed(1)}%</strong> ({c.horasGanadas}/{c.horasTotales} H/H)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </article>
      </section>

      {/* Tabla ordenable de entregables */}
      <section className="tarjeta" aria-label="Tabla de entregables del proyecto">
        <div className="card-head">
          <div>
            <h2 className="card-title">
              Entregables ({metricasFiltradas.length} de {metricasProyecto.length})
            </h2>
            <p className="card-desc">
              Ordena por cualquier columna o haz clic en una fila para inspeccionar hitos y cálculo de horas.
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
                    Entregable <span>{indicadorOrden('titulo')}</span>
                  </button>
                </th>
                <th>
                  <button type="button" className="sort-btn" onClick={() => cambiarOrden('disciplina')}>
                    Disc. <span>{indicadorOrden('disciplina')}</span>
                  </button>
                </th>
                <th>
                  <button type="button" className="sort-btn" onClick={() => cambiarOrden('horas')}>
                    H/H Base <span>{indicadorOrden('horas')}</span>
                  </button>
                </th>
                <th>
                  <button type="button" className="sort-btn" onClick={() => cambiarOrden('hito')}>
                    Próximo hito <span>{indicadorOrden('hito')}</span>
                  </button>
                </th>
                <th>Estado documental</th>
                <th>
                  <button type="button" className="sort-btn" onClick={() => cambiarOrden('atraso')}>
                    Atraso / Nivel <span>{indicadorOrden('atraso')}</span>
                  </button>
                </th>
                <th>
                  <button type="button" className="sort-btn" onClick={() => cambiarOrden('avance')}>
                    Avance <span>{indicadorOrden('avance')}</span>
                  </button>
                </th>
                <th>Origen</th>
              </tr>
            </thead>
            <tbody>
              {metricasFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: 28 }} className="tenue">
                    Ningún entregable coincide con los filtros actuales.
                  </td>
                </tr>
              ) : (
                metricasFiltradas.map((m) => (
                  <tr
                    key={m.producto.id}
                    className={`is-clickable ${m.nivel === 'sin_linea_base' ? 'is-sin-lb' : ''}`}
                    onClick={() => setProductoSeleccionadoId(m.producto.id)}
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
                    <td className="num-tab">
                      {m.producto.tieneLineaBase ? (
                        <strong>{m.horasPresupuestadas}</strong>
                      ) : (
                        <span className="tenue">—</span>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <div>{m.proximoHitoLabel}</div>
                      {m.proximoHitoFecha && (
                        <div className="tenue mono" style={{ fontSize: 11.5 }}>
                          {m.proximoHitoFecha}
                        </div>
                      )}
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
                    <td>
                      <div className="prog-inline">
                        <div className="prog-mini-track">
                          <div
                            className="prog-mini-fill"
                            style={{ width: `${m.porcentajeReal}%` }}
                          />
                        </div>
                        <span className="num-tab" style={{ fontWeight: 700, minWidth: 36, textAlign: 'right' }}>
                          {m.porcentajeReal}%
                        </span>
                      </div>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          m.producto.origen === 'feed' ? 'badge-accent' : 'badge-warn'
                        }`}
                      >
                        {m.producto.origen === 'feed' ? 'Feed' : 'Manual D-24'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Drawer de Detalle del Producto */}
      {productoSeleccionado && (
        <DetalleProductoDrawer
          metrica={productoSeleccionado}
          modoFuente={modoFuente}
          onCerrar={() => setProductoSeleccionadoId(null)}
          onEditarLineaBase={() => {
            const codigo = productoSeleccionado.producto.codigo
            setProductoSeleccionadoId(null)
            alIrALineaBase(codigo)
          }}
        />
      )}

      {/* Modal de Corte §9.1 */}
      {modalCorteAbierto && (
        <div
          className="overlay is-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-corte-title"
          onClick={() => setModalCorteAbierto(false)}
        >
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3 id="modal-corte-title">Registrar corte verificado (§9.1)</h3>
                <p className="card-desc">
                  Congela la instantánea de avance ponderado, horas ganadas e integridad del proyecto {proyecto.codigo}.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                aria-label="Cerrar modal"
                onClick={() => setModalCorteAbierto(false)}
              >
                <IconClose />
              </button>
            </div>
            <div className="modal-body">
              <div className="aviso-box" style={{ marginBottom: 14 }}>
                Los cortes §9.1 son inmutables y respaldan informes gerenciales de avance físico aunque el feed temporalmente cambie.
              </div>
              <div className="form-grid" style={{ marginBottom: 14 }}>
                <div className="tarjeta" style={{ padding: 12 }}>
                  <div className="filtro-label">Avance real ponderado</div>
                  <strong className="num-tab" style={{ fontSize: 20 }}>
                    {resumen.avanceRealPonderado.toFixed(1)}%
                  </strong>
                  <div className="tenue" style={{ fontSize: 12 }}>
                    Planificado: {resumen.avancePlanificadoPonderado.toFixed(1)}%
                  </div>
                </div>
                <div className="tarjeta" style={{ padding: 12 }}>
                  <div className="filtro-label">Horas ganadas / Base</div>
                  <strong className="num-tab" style={{ fontSize: 20 }}>
                    {resumen.horasGanadas} / {resumen.horasTotales}
                  </strong>
                  <div className="tenue" style={{ fontSize: 12 }}>
                    Sin línea base: {resumen.sinLineaBase} productos
                  </div>
                </div>
              </div>
              <div className="form-field is-full">
                <label htmlFor="nota-corte">Nota del corte semanal</label>
                <textarea
                  id="nota-corte"
                  rows={3}
                  className="input-ctl"
                  value={notaCorte}
                  onChange={(e) => setNotaCorte(e.target.value)}
                />
              </div>
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn"
                onClick={() => setModalCorteAbierto(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={confirmarRegistroCorte}
              >
                <IconCheck />
                Confirmar snapshot §9.1
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

function DetalleProductoDrawer({
  metrica,
  modoFuente,
  onCerrar,
  onEditarLineaBase,
}: {
  metrica: MetricaProducto
  modoFuente: ModoFuente
  onCerrar: () => void
  onEditarLineaBase: () => void
}) {
  const { producto } = metrica
  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-prod-title"
      onClick={onCerrar}
    >
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <span className="badge badge-accent mono">{producto.codigo}</span>
            <h3 id="drawer-prod-title" style={{ marginTop: 6 }}>
              {producto.titulo}
            </h3>
            <p className="card-desc">
              {DISCIPLINAS[producto.disciplina].nombre} · {producto.responsable} ·{' '}
              {producto.origen === 'feed' ? 'Control de Documentos' : 'Respaldo Manual D-24'}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            aria-label="Cerrar detalle"
            onClick={onCerrar}
          >
            <IconClose />
          </button>
        </div>

        <div className="drawer-body">
          <div className="form-grid" style={{ marginBottom: 16 }}>
            <div className="tarjeta" style={{ padding: 12 }}>
              <div className="filtro-label">Avance aplicado ({modoFuente})</div>
              <strong style={{ fontSize: 22 }} className="num-tab">
                {metrica.porcentajeReal}%
              </strong>
              <div className="tenue" style={{ fontSize: 12 }}>
                Doc: {producto.porcentajeDocumental}% · Manual:{' '}
                {producto.porcentajeManual !== null ? `${producto.porcentajeManual}%` : '—'}
              </div>
            </div>
            <div className="tarjeta" style={{ padding: 12 }}>
              <div className="filtro-label">Peso en línea base</div>
              <strong style={{ fontSize: 22 }} className="num-tab">
                {producto.tieneLineaBase ? `${metrica.horasPresupuestadas} H/H` : 'Sin LB'}
              </strong>
              <div className="tenue" style={{ fontSize: 12 }}>
                Ganadas: {metrica.horasGanadas} H/H · Plan al corte: {metrica.horasPlanificadas} H/H
              </div>
            </div>
          </div>

          <div className="tarjeta" style={{ marginBottom: 16, padding: 14 }}>
            <div className="filtro-label" style={{ marginBottom: 6 }}>
              Trazabilidad documental (D-28 solo lectura)
            </div>
            <div style={{ display: 'grid', gap: 6, fontSize: 13 }}>
              <div>
                Estado actual: <strong>{producto.estadoDocumental}</strong> ({producto.revisionActual})
              </div>
              <div>
                Última emisión: <strong className="mono">{producto.ultimaEmision}</strong>
              </div>
              <div>
                Último dictamen: <strong>{producto.ultimoDictamen}</strong>
              </div>
              <div>
                Hash de sincronización: <code className="mono">{producto.hashSincronizacion}</code>
              </div>
            </div>
          </div>

          <div>
            <h4 style={{ marginBottom: 10 }}>Hitos planificados en línea base vigente</h4>
            {!producto.tieneLineaBase || producto.hitos.length === 0 ? (
              <div className="aviso-box aviso-warn">
                Este entregable aún no tiene horas ni hitos programados. Asígnalos en la pestaña{' '}
                <strong>Línea base</strong> para incluirlo en la curva y el ponderado del proyecto.
              </div>
            ) : (
              <table className="tabla">
                <thead>
                  <tr>
                    <th>Hito</th>
                    <th>% Obj.</th>
                    <th>Fecha plan</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {producto.hitos.map((h) => (
                    <tr key={h.id}>
                      <td>
                        <strong>{h.codigoHito}</strong> · {h.etiqueta}
                      </td>
                      <td className="num-tab">{h.porcentajeObjetivo}%</td>
                      <td className="mono">{h.fechaPlanificada}</td>
                      <td>
                        {metrica.porcentajeReal >= h.porcentajeObjetivo ? (
                          <span className="badge badge-ok">
                            Cumplido {h.fechaReal ? `(${h.fechaReal})` : ''}
                          </span>
                        ) : (
                          <span className="badge badge-slate">Pendiente</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <div className="drawer-foot">
          <button type="button" className="btn" onClick={onCerrar}>
            Cerrar
          </button>
          <button type="button" className="btn btn-primary" onClick={onEditarLineaBase}>
            <IconSliders size={15} />
            Editar horas / hitos en Línea base
          </button>
        </div>
      </aside>
    </div>
  )
}
