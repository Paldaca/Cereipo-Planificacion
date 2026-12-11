import { useEffect, useMemo, useState } from 'react'

import {
  DISCIPLINAS,
  type DisciplinaCodigo,
  type HitoPlanificadoDemo,
  type ProductoDemo,
  type ProyectoDemoInfo,
  type ReglaAvanceDemo,
  type RolDemo,
  type VersionLineaBaseDemo,
} from '../datosDemo'
import {
  IconCheck,
  IconClose,
  IconPlus,
  IconUpload,
} from '../components/Iconos'

interface Props {
  proyecto: ProyectoDemoInfo
  productos: ProductoDemo[]
  versiones: VersionLineaBaseDemo[]
  regla: ReglaAvanceDemo
  rolDemo: RolDemo
  codigoPreseleccionado: string | null
  alLimpiarPreseleccion: () => void
  alGuardarPlanProducto: (
    productoId: string,
    horas: number,
    hitos: HitoPlanificadoDemo[],
  ) => void
  alCrearVersion: (version: VersionLineaBaseDemo) => void
  alPublicarVersion: (versionId: string) => void
  alGuardarRegla: (regla: ReglaAvanceDemo) => void
  alImportarLoteExcel: (
    items: Array<{ codigo: string; horas: number; fechaE02: string; fechaIFR: string; fechaIFC: string }>,
  ) => void
}

type SubTab = 'productos' | 'excel' | 'reglas'

const FILAS_EXCEL_DEMO = [
  {
    codigo: 'PRY01-PRO-ESP-018',
    titulo: 'Especificación técnica membranas de ultrafiltración (Adenda)',
    horas: 140,
    fechaE02: '2026-12-12',
    fechaIFR: '2026-12-20',
    fechaIFC: '2027-01-08',
    estadoMatch: 'Nuevo · sin LB previa',
  },
  {
    codigo: 'PRY01-ELE-ESP-014',
    titulo: 'Especificación variadores de frecuencia baja tensión',
    horas: 120,
    fechaE02: '2026-12-10',
    fechaIFR: '2026-12-18',
    fechaIFC: '2027-01-05',
    estadoMatch: 'Nuevo · sin LB previa',
  },
  {
    codigo: 'PRY01-MEC-ESP-021',
    titulo: 'Criterios de selección puente grúa sala de sopladores',
    horas: 95,
    fechaE02: '2026-12-15',
    fechaIFR: '2026-12-24',
    fechaIFC: '2027-01-12',
    estadoMatch: 'Manual D-24 · sin LB previa',
  },
]

export default function LineaBasePage({
  proyecto,
  productos,
  versiones,
  regla,
  rolDemo,
  codigoPreseleccionado,
  alLimpiarPreseleccion,
  alGuardarPlanProducto,
  alCrearVersion,
  alPublicarVersion,
  alGuardarRegla,
  alImportarLoteExcel,
}: Props) {
  const esPlanificador = rolDemo === 'planificador'
  const [subTab, setSubTab] = useState<SubTab>('productos')
  const [versionSeleccionadaId, setVersionSeleccionadaId] = useState<string>(
    () => versiones.find((v) => v.estado === 'vigente')?.id ?? versiones[0]?.id ?? '',
  )
  const [soloSinLB, setSoloSinLB] = useState(false)
  const [filtroDisc, setFiltroDisc] = useState<'TODAS' | DisciplinaCodigo>('TODAS')
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [modalVersion, setModalVersion] = useState(false)
  const [nombreNuevaVersion, setNombreNuevaVersion] = useState('Reprogramación diciembre')
  const [notaNuevaVersion, setNotaNuevaVersion] = useState(
    'Incorpora entregables nuevos recibidos desde Control de Documentos.',
  )
  const [reglaEdit, setReglaEdit] = useState<ReglaAvanceDemo>(regla)

  useEffect(() => {
    setReglaEdit(regla)
  }, [regla])

  useEffect(() => {
    if (!versiones.some((v) => v.id === versionSeleccionadaId)) {
      const vigente = versiones.find((v) => v.estado === 'vigente') ?? versiones[0]
      setVersionSeleccionadaId(vigente?.id ?? '')
    }
  }, [versiones, versionSeleccionadaId])

  useEffect(() => {
    if (!codigoPreseleccionado) return
    const encontrado = productos.find((p) => p.codigo === codigoPreseleccionado)
    if (encontrado) {
      setSubTab('productos')
      setEditandoId(encontrado.id)
    }
    alLimpiarPreseleccion()
  }, [codigoPreseleccionado, productos, alLimpiarPreseleccion])

  const versionActiva = useMemo(
    () => versiones.find((v) => v.id === versionSeleccionadaId) ?? versiones[0],
    [versiones, versionSeleccionadaId],
  )

  const sinLBCount = useMemo(
    () => productos.filter((p) => !p.tieneLineaBase).length,
    [productos],
  )

  const horasTotalesProyecto = useMemo(
    () => productos.reduce((acc, p) => acc + (p.horasPresupuestadas ?? 0), 0),
    [productos],
  )

  const productosFiltrados = useMemo(() => {
    return productos
      .filter((p) => {
        if (soloSinLB && p.tieneLineaBase) return false
        if (filtroDisc !== 'TODAS' && p.disciplina !== filtroDisc) return false
        return true
      })
      .sort((a, b) => Number(a.tieneLineaBase) - Number(b.tieneLineaBase))
  }, [productos, soloSinLB, filtroDisc])

  const productoEditando = useMemo(
    () => productos.find((p) => p.id === editandoId) ?? null,
    [productos, editandoId],
  )

  function crearNuevaVersionDemo() {
    const siguienteNum = versiones.length + 1
    const codigo = `LB-${String(siguienteNum).padStart(2, '0')}`
    const ahora = new Date().toISOString().slice(0, 19)
    const nueva: VersionLineaBaseDemo = {
      id: `lb-${Date.now()}`,
      proyecto: proyecto.codigo,
      codigo,
      nombre: nombreNuevaVersion.trim() || `Versión ${codigo}`,
      estado: 'borrador',
      creadaEn: ahora,
      publicadaEn: null,
      creadaPor: 'M. Rodríguez (Planificador)',
      productosCubiertos: productos.filter((p) => p.tieneLineaBase).length,
      horasTotales: horasTotalesProyecto,
      nota: notaNuevaVersion.trim(),
    }
    alCrearVersion(nueva)
    setVersionSeleccionadaId(nueva.id)
    setModalVersion(false)
  }

  return (
    <main className="pagina">
      <div className="page-header">
        <div>
          <h1>Línea base y programación · {proyecto.codigo}</h1>
          <p className="page-subtitle">
            Asigna horas presupuestadas, fechas de hitos y reglas de avance ponderado por producto.
          </p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn"
            disabled={!esPlanificador}
            onClick={() => setModalVersion(true)}
          >
            <IconPlus />
            Clonar nueva versión
          </button>
          {versionActiva?.estado === 'borrador' && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={!esPlanificador}
              onClick={() => alPublicarVersion(versionActiva.id)}
            >
              <IconCheck />
              Publicar {versionActiva.codigo} como vigente
            </button>
          )}
        </div>
      </div>

      {!esPlanificador && (
        <div className="aviso-box aviso-warn" style={{ marginBottom: 16 }}>
          Estás viendo como <strong>Gerente de proyecto</strong> (solo lectura). Cambia al rol{' '}
          <strong>Planificador</strong> en la barra superior para editar horas, hitos o versiones.
        </div>
      )}

      {/* Selector de versión */}
      <section className="tarjeta" style={{ marginBottom: 16 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <label htmlFor="sel-version" style={{ fontWeight: 700, fontSize: 13 }}>
              Versión de línea base:
            </label>
            <select
              id="sel-version"
              className="input-ctl"
              value={versionSeleccionadaId}
              onChange={(e) => setVersionSeleccionadaId(e.target.value)}
            >
              {versiones.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.codigo} · {v.nombre} ({v.estado.toUpperCase()})
                </option>
              ))}
            </select>
            {versionActiva && (
              <span
                className={`badge ${
                  versionActiva.estado === 'vigente'
                    ? 'badge-ok'
                    : versionActiva.estado === 'borrador'
                      ? 'badge-warn'
                      : 'badge-slate'
                }`}
              >
                {versionActiva.estado === 'vigente'
                  ? 'Vigente en Dashboard'
                  : versionActiva.estado === 'borrador'
                    ? 'Borrador editable'
                    : 'Histórica inmutable'}
              </span>
            )}
          </div>

          <div className="banner-corte-meta">
            <span>
              Cobertura: <strong>{productos.length - sinLBCount}/{productos.length} productos</strong>
            </span>
            <span>
              Pendientes sin LB: <strong style={{ color: sinLBCount > 0 ? 'var(--warn-fg)' : 'var(--ok-fg)' }}>{sinLBCount}</strong>
            </span>
            <span>
              Total programado: <strong className="num-tab">{horasTotalesProyecto.toLocaleString('es-VE')} H/H</strong>
            </span>
          </div>
        </div>
      </section>

      {/* Subpestañas */}
      <div className="subtabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'productos'}
          className={`subtab ${subTab === 'productos' ? 'is-active' : ''}`}
          onClick={() => setSubTab('productos')}
        >
          Productos e hitos ({productos.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'excel'}
          className={`subtab ${subTab === 'excel' ? 'is-active' : ''}`}
          onClick={() => setSubTab('excel')}
        >
          Importar plantilla Excel (.xlsx)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'reglas'}
          className={`subtab ${subTab === 'reglas' ? 'is-active' : ''}`}
          onClick={() => setSubTab('reglas')}
        >
          Reglas de avance (%)
        </button>
      </div>

      {subTab === 'productos' && (
        <section className="tarjeta">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 14,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`btn btn-sm ${soloSinLB ? 'btn-primary' : ''}`}
                onClick={() => setSoloSinLB((v) => !v)}
              >
                {soloSinLB ? `Mostrando solo Sin LB (${sinLBCount})` : `Filtrar Sin línea base (${sinLBCount})`}
              </button>

              <select
                aria-label="Filtrar disciplina en línea base"
                className="select-compact"
                value={filtroDisc}
                onChange={(e) =>
                  setFiltroDisc(e.target.value as 'TODAS' | DisciplinaCodigo)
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
            <span className="tenue" style={{ fontSize: 12.5 }}>
              Cualquier cambio aquí actualiza el Dashboard inmediatamente.
            </span>
          </div>

          <div className="table-wrap">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Entregable</th>
                  <th>Disc.</th>
                  <th>Origen</th>
                  <th>Horas H/H</th>
                  <th>E02 (50%)</th>
                  <th>IFR (80%)</th>
                  <th>IFC (100%)</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {productosFiltrados.map((p) => {
                  const hE02 = p.hitos.find((h) => h.codigoHito === 'E02')
                  const hIFR = p.hitos.find((h) => h.codigoHito === 'IFR')
                  const hIFC = p.hitos.find((h) => h.codigoHito === 'IFC')
                  return (
                    <tr key={p.id} className={!p.tieneLineaBase ? 'is-sin-lb' : ''}>
                      <td className="mono" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {p.codigo}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{p.titulo}</div>
                        {!p.tieneLineaBase && (
                          <span className="badge badge-warn" style={{ marginTop: 4 }}>
                            Sin línea base asignada
                          </span>
                        )}
                      </td>
                      <td>
                        <span className="badge badge-slate">{p.disciplina}</span>
                      </td>
                      <td>
                        <span className={`badge ${p.origen === 'feed' ? 'badge-accent' : 'badge-warn'}`}>
                          {p.origen === 'feed' ? 'Feed' : 'Manual'}
                        </span>
                      </td>
                      <td className="num-tab">
                        {p.horasPresupuestadas !== null ? (
                          <strong>{p.horasPresupuestadas}</strong>
                        ) : (
                          <span className="tenue">—</span>
                        )}
                      </td>
                      <td className="mono">{hE02?.fechaPlanificada ?? '—'}</td>
                      <td className="mono">{hIFR?.fechaPlanificada ?? '—'}</td>
                      <td className="mono">{hIFC?.fechaPlanificada ?? '—'}</td>
                      <td>
                        <button
                          type="button"
                          className={`btn btn-sm ${!p.tieneLineaBase ? 'btn-soft' : ''}`}
                          disabled={!esPlanificador}
                          onClick={() => setEditandoId(p.id)}
                        >
                          {p.tieneLineaBase ? 'Editar' : 'Programar'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {subTab === 'excel' && (
        <section className="tarjeta">
          <div className="card-head">
            <div>
              <h2 className="card-title">Carga masiva desde plantilla Excel (.xlsx)</h2>
              <p className="card-desc">
                En producción procesa archivos reales vía <code>openpyxl</code> (etapa 3 ya implementada en backend). Aquí puedes previsualizar y aplicar los 3 entregables pendientes de {proyecto.codigo}.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!esPlanificador || sinLBCount === 0}
              onClick={() => alImportarLoteExcel(FILAS_EXCEL_DEMO)}
            >
              <IconUpload />
              Aplicar carga demo a los pendientes ({FILAS_EXCEL_DEMO.length})
            </button>
          </div>

          <div className="table-wrap">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Código detectado</th>
                  <th>Entregable</th>
                  <th>Horas H/H</th>
                  <th>Hito E02</th>
                  <th>Hito IFR</th>
                  <th>Hito IFC</th>
                  <th>Validación</th>
                </tr>
              </thead>
              <tbody>
                {FILAS_EXCEL_DEMO.map((row) => (
                  <tr key={row.codigo}>
                    <td className="mono" style={{ fontWeight: 600 }}>
                      {row.codigo}
                    </td>
                    <td>{row.titulo}</td>
                    <td className="num-tab">
                      <strong>{row.horas}</strong>
                    </td>
                    <td className="mono">{row.fechaE02}</td>
                    <td className="mono">{row.fechaIFR}</td>
                    <td className="mono">{row.fechaIFC}</td>
                    <td>
                      <span className="badge badge-ok">{row.estadoMatch}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {subTab === 'reglas' && (
        <section className="tarjeta">
          <div className="card-head">
            <div>
              <h2 className="card-title">Regla de avance físico por hito documental</h2>
              <p className="card-desc">
                Define el % ganado al alcanzar cada estado en Control de Documentos.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!esPlanificador}
              onClick={() => alGuardarRegla(reglaEdit)}
            >
              <IconCheck />
              Guardar regla
            </button>
          </div>

          <div className="table-wrap">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Código hito</th>
                  <th>Descripción</th>
                  <th>% Avance reconocido</th>
                </tr>
              </thead>
              <tbody>
                {reglaEdit.hitos.map((h, idx) => (
                  <tr key={h.codigo}>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {h.codigo}
                    </td>
                    <td>{h.etiqueta}</td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        disabled={!esPlanificador}
                        className="input-ctl num-tab"
                        style={{ width: 96 }}
                        value={h.porcentaje}
                        onChange={(e) => {
                          const val = Math.max(0, Math.min(100, Number(e.target.value) || 0))
                          setReglaEdit((prev) => ({
                            ...prev,
                            hitos: prev.hitos.map((item, i) =>
                              i === idx ? { ...item, porcentaje: val } : item,
                            ),
                          }))
                        }}
                      />{' '}
                      %
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {productoEditando && (
        <EditorProductoDrawer
          producto={productoEditando}
          regla={reglaEdit}
          onCerrar={() => setEditandoId(null)}
          onGuardar={(horas, hitos) => {
            alGuardarPlanProducto(productoEditando.id, horas, hitos)
            setEditandoId(null)
          }}
        />
      )}

      {modalVersion && (
        <div
          className="overlay is-center"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalVersion(false)}
        >
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3>Clonar nueva versión de línea base</h3>
                <p className="card-desc">
                  Crea un borrador editable preservando las versiones históricas publicadas.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setModalVersion(false)}
              >
                <IconClose />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="form-field is-full">
                  <label htmlFor="lb-nombre">Nombre de la versión</label>
                  <input
                    id="lb-nombre"
                    className="input-ctl"
                    value={nombreNuevaVersion}
                    onChange={(e) => setNombreNuevaVersion(e.target.value)}
                  />
                </div>
                <div className="form-field is-full">
                  <label htmlFor="lb-nota">Justificación / cambio de alcance</label>
                  <textarea
                    id="lb-nota"
                    rows={3}
                    className="input-ctl"
                    value={notaNuevaVersion}
                    onChange={(e) => setNotaNuevaVersion(e.target.value)}
                  />
                </div>
              </div>
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn"
                onClick={() => setModalVersion(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={crearNuevaVersionDemo}
              >
                Crear borrador
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

function EditorProductoDrawer({
  producto,
  regla,
  onCerrar,
  onGuardar,
}: {
  producto: ProductoDemo
  regla: ReglaAvanceDemo
  onCerrar: () => void
  onGuardar: (horas: number, hitos: HitoPlanificadoDemo[]) => void
}) {
  const [horas, setHoras] = useState<number>(producto.horasPresupuestadas ?? 120)
  const [fechaE02, setFechaE02] = useState(
    producto.hitos.find((h) => h.codigoHito === 'E02')?.fechaPlanificada ?? '2026-12-14',
  )
  const [fechaIFR, setFechaIFR] = useState(
    producto.hitos.find((h) => h.codigoHito === 'IFR')?.fechaPlanificada ?? '2026-12-22',
  )
  const [fechaIFC, setFechaIFC] = useState(
    producto.hitos.find((h) => h.codigoHito === 'IFC')?.fechaPlanificada ?? '2027-01-09',
  )

  const pct = (cod: 'E02' | 'IFR' | 'IFC', fallback: number) =>
    regla.hitos.find((r) => r.codigo === cod)?.porcentaje ?? fallback

  function guardar() {
    const nuevosHitos: HitoPlanificadoDemo[] = [
      {
        id: `${producto.id}-e02`,
        codigoHito: 'E02',
        etiqueta: 'Rev. interna',
        porcentajeObjetivo: pct('E02', 50),
        fechaPlanificada: fechaE02,
        cumplido: producto.porcentajeDocumental >= pct('E02', 50),
      },
      {
        id: `${producto.id}-ifr`,
        codigoHito: 'IFR',
        etiqueta: 'Emitido IFR',
        porcentajeObjetivo: pct('IFR', 80),
        fechaPlanificada: fechaIFR,
        cumplido: producto.porcentajeDocumental >= pct('IFR', 80),
      },
      {
        id: `${producto.id}-ifc`,
        codigoHito: 'IFC',
        etiqueta: 'Emitido IFC',
        porcentajeObjetivo: pct('IFC', 100),
        fechaPlanificada: fechaIFC,
        cumplido: producto.porcentajeDocumental >= pct('IFC', 100),
      },
    ]
    onGuardar(Math.max(1, horas), nuevosHitos)
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" onClick={onCerrar}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <span className="badge badge-accent mono">{producto.codigo}</span>
            <h3 style={{ marginTop: 6 }}>{producto.titulo}</h3>
            <p className="card-desc">
              Asigna el peso en horas hombre y las fechas objetivo por hito.
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={onCerrar}>
            <IconClose />
          </button>
        </div>
        <div className="drawer-body">
          <div className="form-grid">
            <div className="form-field is-full">
              <label htmlFor="ed-horas">Horas presupuestadas (H/H)</label>
              <input
                id="ed-horas"
                type="number"
                min={1}
                className="input-ctl num-tab"
                value={horas}
                onChange={(e) => setHoras(Number(e.target.value) || 0)}
              />
            </div>

            <div className="form-field is-full">
              <label htmlFor="ed-e02">Fecha Hito E02 ({pct('E02', 50)}%)</label>
              <input
                id="ed-e02"
                type="date"
                className="input-ctl mono"
                value={fechaE02}
                onChange={(e) => setFechaE02(e.target.value)}
              />
            </div>

            <div className="form-field is-full">
              <label htmlFor="ed-ifr">Fecha Hito IFR ({pct('IFR', 80)}%)</label>
              <input
                id="ed-ifr"
                type="date"
                className="input-ctl mono"
                value={fechaIFR}
                onChange={(e) => setFechaIFR(e.target.value)}
              />
            </div>

            <div className="form-field is-full">
              <label htmlFor="ed-ifc">Fecha Hito IFC ({pct('IFC', 100)}%)</label>
              <input
                id="ed-ifc"
                type="date"
                className="input-ctl mono"
                value={fechaIFC}
                onChange={(e) => setFechaIFC(e.target.value)}
              />
            </div>
          </div>
        </div>
        <div className="drawer-foot">
          <button type="button" className="btn" onClick={onCerrar}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primary" onClick={guardar}>
            <IconCheck />
            Guardar en línea base
          </button>
        </div>
      </aside>
    </div>
  )
}
