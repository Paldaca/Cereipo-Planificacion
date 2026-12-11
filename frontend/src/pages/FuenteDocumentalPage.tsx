import { useMemo, useState } from 'react'

import {
  DISCIPLINAS,
  type DisciplinaCodigo,
  type EstadoFeedEntidad,
  type ProductoDemo,
  type ProyectoDemoInfo,
  type RolDemo,
} from '../datosDemo'
import {
  IconCheck,
  IconClose,
  IconPlus,
  IconRefresh,
  IconShieldCheck,
} from '../components/Iconos'

interface Props {
  proyecto: ProyectoDemoInfo
  productos: ProductoDemo[]
  estadosFeed: EstadoFeedEntidad[]
  rolDemo: RolDemo
  alSincronizar: () => void
  alReconciliar: () => void
  alCrearProductoManual: (nuevo: ProductoDemo) => void
  alActualizarAvanceManual: (productoId: string, porcentaje: number) => void
}

export default function FuenteDocumentalPage({
  proyecto,
  productos,
  estadosFeed,
  rolDemo,
  alSincronizar,
  alReconciliar,
  alCrearProductoManual,
  alActualizarAvanceManual,
}: Props) {
  const esPlanificador = rolDemo === 'planificador'
  const [modalManual, setModalManual] = useState(false)
  const [codigoNuevo, setCodigoNuevo] = useState(`${proyecto.codigo.replace('-', '')}-INS-ESP-030`)
  const [tituloNuevo, setTituloNuevo] = useState('Especificación analizadores en línea de cloro libre')
  const [disciplinaNueva, setDisciplinaNueva] = useState<DisciplinaCodigo>('INS')
  const [responsableNuevo, setResponsableNuevo] = useState('Ing. D. Gómez')
  const [avanceNuevo, setAvanceNuevo] = useState(25)
  const [resultadoReconciliacion, setResultadoReconciliacion] = useState<string | null>(null)

  const productosFeed = useMemo(
    () => productos.filter((p) => p.origen === 'feed'),
    [productos],
  )
  const productosManuales = useMemo(
    () => productos.filter((p) => p.origen === 'manual'),
    [productos],
  )

  function crearManual() {
    if (!codigoNuevo.trim() || !tituloNuevo.trim()) return
    const ahora = new Date().toISOString().slice(0, 19)
    alCrearProductoManual({
      id: `p-man-${Date.now()}`,
      proyecto: proyecto.codigo,
      codigo: codigoNuevo.trim().toUpperCase(),
      titulo: tituloNuevo.trim(),
      disciplina: disciplinaNueva,
      origen: 'manual',
      estadoDocumental: 'En elaboración (E01)',
      ultimaEmision: '—',
      ultimoDictamen: 'Alta manual D-24',
      porcentajeDocumental: 0,
      porcentajeManual: Math.max(0, Math.min(100, avanceNuevo)),
      tieneLineaBase: false,
      horasPresupuestadas: null,
      fechaCorteObjetivo: null,
      responsable: responsableNuevo.trim() || 'Por asignar',
      revisionActual: 'Manual',
      hashSincronizacion: 'manual-d24',
      actualizadoEn: ahora,
      hitos: [],
    })
    setModalManual(false)
  }

  return (
    <main className="pagina">
      <div className="page-header">
        <div>
          <h1>Fuente documental y respaldo manual (D-24) · {proyecto.codigo}</h1>
          <p className="page-subtitle">
            Consumo del feed de <strong>Control de Documentos</strong> (solo lectura, D-28) y captura manual contingente.
          </p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn"
            onClick={() => {
              alReconciliar()
              setResultadoReconciliacion(
                `Integridad verificada · ${productosFeed.length} productos con SHA-256 coincidente (0 desfasados).`,
              )
            }}
          >
            <IconShieldCheck />
            Reconciliar SHA-256
          </button>

          <button type="button" className="btn btn-soft" onClick={alSincronizar}>
            <IconRefresh />
            Sincronizar feed ahora
          </button>

          <button
            type="button"
            className="btn btn-primary"
            disabled={!esPlanificador}
            onClick={() => setModalManual(true)}
          >
            <IconPlus />
            Registrar producto manual (D-24)
          </button>
        </div>
      </div>

      {resultadoReconciliacion && (
        <div className="aviso-box" style={{ marginBottom: 16 }}>
          <strong>Reconciliación completada:</strong> {resultadoReconciliacion}
        </div>
      )}

      {/* Tarjetas de estado del feed */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 12,
          marginBottom: 16,
        }}
        aria-label="Estado de suscripción al feed"
      >
        {estadosFeed.map((e) => (
          <article key={e.entidad} className="tarjeta">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span className="badge badge-ok">Sincronizado</span>
              <span className="mono tenue" style={{ fontSize: 11.5 }}>
                {e.hashLote}
              </span>
            </div>
            <h3 style={{ marginTop: 8, fontSize: 14.5 }}>{e.etiqueta}</h3>
            <div className="mono tenue" style={{ fontSize: 12, marginTop: 2 }}>
              {e.entidad}
            </div>
            <div style={{ marginTop: 10, fontSize: 12.5, color: 'var(--ink-500)', display: 'grid', gap: 4 }}>
              <div>
                Cursor: <strong className="mono">{e.ultimoCursor}</strong>
              </div>
              <div>
                Registros proyectados: <strong className="num-tab">{e.registrosRecibidos}</strong>
              </div>
              <div>
                Última ejecución: <strong className="mono">{e.ultimaSincronizacion.replace('T', ' ')}</strong>
              </div>
            </div>
          </article>
        ))}
      </section>

      {/* Sección Respaldo Manual D-24 */}
      <section className="tarjeta" style={{ marginBottom: 16 }}>
        <div className="card-head">
          <div>
            <h2 className="card-title">Entregables de respaldo manual (D-24) ({productosManuales.length})</h2>
            <p className="card-desc">
              Activos cuando Control de Documentos no está disponible o para entregables contingentes. Activa &ldquo;Fuente: Mixto&rdquo; o &ldquo;Respaldo Manual&rdquo; arriba para ver su efecto en el Dashboard.
            </p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="tabla">
            <thead>
              <tr>
                <th>Código</th>
                <th>Entregable</th>
                <th>Disc.</th>
                <th>Línea base</th>
                <th>% Manual reportado</th>
                <th>Última actualización</th>
              </tr>
            </thead>
            <tbody>
              {productosManuales.length === 0 ? (
                <tr>
                  <td colSpan={6} className="tenue" style={{ textAlign: 'center', padding: 20 }}>
                    Sin registros manuales D-24 en este proyecto.
                  </td>
                </tr>
              ) : (
                productosManuales.map((p) => (
                  <tr key={p.id}>
                    <td className="mono" style={{ fontWeight: 600 }}>
                      {p.codigo}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.titulo}</div>
                      <div className="tenue" style={{ fontSize: 12 }}>
                        {p.responsable}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-slate">{p.disciplina}</span>
                    </td>
                    <td>
                      {p.tieneLineaBase ? (
                        <span className="badge badge-ok">{p.horasPresupuestadas} H/H</span>
                      ) : (
                        <span className="badge badge-warn">Sin LB</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          disabled={!esPlanificador}
                          value={p.porcentajeManual ?? 0}
                          onChange={(e) =>
                            alActualizarAvanceManual(p.id, Number(e.target.value))
                          }
                        />
                        <strong className="num-tab" style={{ minWidth: 38 }}>
                          {p.porcentajeManual ?? 0}%
                        </strong>
                      </div>
                    </td>
                    <td className="mono tenue">{p.actualizadoEn.replace('T', ' ')}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Sección Feed Control de Documentos (Solo lectura) */}
      <section className="tarjeta">
        <div className="card-head">
          <div>
            <h2 className="card-title">Proyección del feed Control de Documentos ({productosFeed.length})</h2>
            <p className="card-desc">
              Propiedad exclusiva de Control de Documentos (D-28): solo lectura en Planificación.
            </p>
          </div>
          <span className="badge badge-accent">Solo lectura D-28</span>
        </div>

        <div className="table-wrap">
          <table className="tabla">
            <thead>
              <tr>
                <th>Código</th>
                <th>Título documental</th>
                <th>Disc.</th>
                <th>Estado doc.</th>
                <th>Última emisión</th>
                <th>% Calculado por regla</th>
                <th>Hash</th>
              </tr>
            </thead>
            <tbody>
              {productosFeed.map((p) => (
                <tr key={p.id}>
                  <td className="mono" style={{ fontWeight: 600 }}>
                    {p.codigo}
                  </td>
                  <td>{p.titulo}</td>
                  <td>
                    <span className="badge badge-slate">{p.disciplina}</span>
                  </td>
                  <td>
                    <span className="badge badge-info">{p.estadoDocumental}</span>
                  </td>
                  <td className="mono">{p.ultimaEmision}</td>
                  <td className="num-tab">
                    <strong>{p.porcentajeDocumental}%</strong>
                  </td>
                  <td className="mono tenue">{p.hashSincronizacion}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {modalManual && (
        <div
          className="overlay is-center"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalManual(false)}
        >
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3>Registrar producto manual (D-24)</h3>
                <p className="card-desc">
                  Se marcará con origen Manual y quedará disponible para asignar horas e hitos en Línea base.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setModalManual(false)}
              >
                <IconClose />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="man-cod">Código del producto</label>
                  <input
                    id="man-cod"
                    className="input-ctl mono"
                    value={codigoNuevo}
                    onChange={(e) => setCodigoNuevo(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="man-disc">Disciplina</label>
                  <select
                    id="man-disc"
                    className="input-ctl"
                    value={disciplinaNueva}
                    onChange={(e) => setDisciplinaNueva(e.target.value as DisciplinaCodigo)}
                  >
                    {(Object.keys(DISCIPLINAS) as DisciplinaCodigo[]).map((cod) => (
                      <option key={cod} value={cod}>
                        {cod} · {DISCIPLINAS[cod].nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field is-full">
                  <label htmlFor="man-tit">Título del entregable</label>
                  <input
                    id="man-tit"
                    className="input-ctl"
                    value={tituloNuevo}
                    onChange={(e) => setTituloNuevo(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="man-resp">Responsable</label>
                  <input
                    id="man-resp"
                    className="input-ctl"
                    value={responsableNuevo}
                    onChange={(e) => setResponsableNuevo(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="man-pct">% Avance manual inicial</label>
                  <input
                    id="man-pct"
                    type="number"
                    min={0}
                    max={100}
                    className="input-ctl num-tab"
                    value={avanceNuevo}
                    onChange={(e) => setAvanceNuevo(Number(e.target.value) || 0)}
                  />
                </div>
              </div>
            </div>
            <div className="modal-foot">
              <button
                type="button"
                className="btn"
                onClick={() => setModalManual(false)}
              >
                Cancelar
              </button>
              <button type="button" className="btn btn-primary" onClick={crearManual}>
                <IconCheck />
                Crear registro D-24
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
