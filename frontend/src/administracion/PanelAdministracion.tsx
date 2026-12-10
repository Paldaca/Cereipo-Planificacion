// Panel de administración de la app (D-42, tarea 2.3c). Obligatorio en toda
// app de la suite. Prototipo con datos de ejemplo: sin sesión ni API.
import {
  useState,
  type Dispatch,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type SetStateAction,
} from 'react'

import './administracion.css'
import { AMBITO_PROPIO, APP, mayuscula, PERMISO_GESTIONAR } from './configuracion'
import { datosEjemplo } from './datosEjemplo'
import {
  accesoEnProyecto,
  ambitosVisibles,
  estaAsignada,
  motivoAdministracion,
  personasConAcceso,
  puedeAdministrar,
  validarAmbitoNuevo,
  veTodos,
  type ErrorAmbito,
  type MotivoAdministracion,
} from './reglas'
import type { AccesoShell, DatosPanel } from './tipos'

const ORIGEN: Record<AccesoShell['origen'], string> = {
  proyecto: 'solo en este proyecto',
  area: 'heredado del área',
  organizacion: 'heredado de la organización',
}

type Pestana = 'ambitos' | 'acceso' | 'bitacora'

function fechaCorta(iso: string): string {
  return new Date(iso).toLocaleString('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function ahoraIso(): string {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 19)
}

type Props = {
  proyecto: string | null
  alCambiarProyecto: (proyecto: string) => void
}

export default function PanelAdministracion({ proyecto, alCambiarProyecto }: Props) {
  const [datos, setDatos] = useState<DatosPanel>(datosEjemplo)
  const usuario = datos.personas.find((p) => p.id === datos.usuarioId)
  const proyectoActual = datos.proyectos.find((p) => p.codigo === proyecto)

  return (
    <div className="adm">
      <div className="adm-franja" role="note">
        <p>
          <strong>Datos de ejemplo.</strong> Prototipo del panel de administración:
          sin sesión ni API hasta que la plantilla tenga el kit (2.5).
        </p>
        <label>
          <span>Ver como</span>
          <select
            value={datos.usuarioId}
            onChange={(e) => {
              const usuarioId = e.target.value
              setDatos((d) => ({ ...d, usuarioId }))
            }}
          >
            {datos.personas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre} · {p.cargo}
              </option>
            ))}
          </select>
        </label>
      </div>
      <header className="adm-cabecera">
        <div>
          <p className="adm-eyebrow">{APP.nombre} · {datos.organizacion}</p>
          <h1>Administración</h1>
        </div>
        <label className="adm-campo adm-campo--linea">
          <span>Proyecto</span>
          <select
            value={proyecto ?? ''}
            onChange={(e) => alCambiarProyecto(e.target.value)}
          >
            {!proyecto && <option value="">Elige un proyecto</option>}
            {datos.proyectos.map((p) => (
              <option key={p.codigo} value={p.codigo}>
                {p.codigo} · {p.nombre}
              </option>
            ))}
          </select>
        </label>
      </header>

      <main className="adm-contenido">
        {!proyectoActual ? (
          <EstadoVacio titulo="Elige un proyecto">
            El panel se administra por proyecto. Entras si eres administrador de la
            organización o si tu rol del proyecto tiene <code>{PERMISO_GESTIONAR}</code>.
          </EstadoVacio>
        ) : !usuario || !puedeAdministrar(datos, usuario.id, proyectoActual.codigo) ? (
          <EstadoVacio titulo={`No administras ${APP.nombre} en ${proyectoActual.codigo}`}>
            {(() => {
              const acceso = usuario && accesoEnProyecto(datos, usuario.id, proyectoActual.codigo)
              return acceso
                ? `Tu rol aquí es «${acceso.rol}» y no incluye el permiso del panel. `
                : 'No tienes acceso a esta app en este proyecto. '
            })()}
            Pide el rol al administrador de la organización en la consola de accesos del Shell.
          </EstadoVacio>
        ) : (
          <PanelProyecto
            key={`${proyectoActual.codigo}-${usuario.id}`}
            motivo={motivoAdministracion(datos, usuario.id, proyectoActual.codigo)!}
            datos={datos}
            setDatos={setDatos}
            proyecto={proyectoActual.codigo}
            quien={usuario.nombre}
          />
        )}
      </main>
    </div>
  )
}

function EstadoVacio({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="adm-vacio">
      <h2>{titulo}</h2>
      <p>{children}</p>
    </section>
  )
}

type PanelProyectoProps = {
  motivo: MotivoAdministracion
  datos: DatosPanel
  setDatos: Dispatch<SetStateAction<DatosPanel>>
  proyecto: string
  quien: string
}

function PanelProyecto({ motivo, datos, setDatos, proyecto, quien }: PanelProyectoProps) {
  const pestanas: { id: Pestana; etiqueta: string }[] = [
    ...(AMBITO_PROPIO ? [{ id: 'ambitos' as const, etiqueta: mayuscula(AMBITO_PROPIO.plural) }] : []),
    { id: 'acceso', etiqueta: 'Acceso' },
    { id: 'bitacora', etiqueta: 'Bitácora' },
  ]
  const [pestana, setPestana] = useState<Pestana>(pestanas[0].id)

  function registrar(accion: string) {
    setDatos((d) => ({
      ...d,
      bitacora: [{ fecha: ahoraIso(), proyecto, quien, accion }, ...d.bitacora],
    }))
  }

  function teclaPestana(e: KeyboardEvent<HTMLButtonElement>, indice: number) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const paso = e.key === 'ArrowRight' ? 1 : -1
    const siguiente = pestanas[(indice + paso + pestanas.length) % pestanas.length]
    setPestana(siguiente.id)
    document.getElementById(`adm-tab-${siguiente.id}`)?.focus()
  }

  const rol = motivo === 'rol-proyecto' ? accesoEnProyecto(datos, datos.usuarioId, proyecto)?.rol : null

  return (
    <>
      <p className="adm-ayuda adm-motivo">
        {motivo === 'admin-organizacion'
          ? 'Entras como administrador de la organización: puedes repartir en todos los proyectos.'
          : `Entras por tu rol «${rol}» en ${proyecto}: solo administras este proyecto.`}
      </p>
      <div className="adm-tabs" role="tablist" aria-label="Secciones del panel">
        {pestanas.map((p, i) => (
          <button
            key={p.id}
            id={`adm-tab-${p.id}`}
            className="adm-tab"
            role="tab"
            aria-selected={pestana === p.id}
            aria-controls={`adm-panel-${p.id}`}
            tabIndex={pestana === p.id ? 0 : -1}
            onClick={() => setPestana(p.id)}
            onKeyDown={(e) => teclaPestana(e, i)}
          >
            {p.etiqueta}
          </button>
        ))}
      </div>

      <section
        id={`adm-panel-${pestana}`}
        role="tabpanel"
        aria-labelledby={`adm-tab-${pestana}`}
      >
        {pestana === 'ambitos' && AMBITO_PROPIO && (
          <PestanaAmbitos datos={datos} setDatos={setDatos} proyecto={proyecto} registrar={registrar} />
        )}
        {pestana === 'acceso' && <PestanaAcceso datos={datos} proyecto={proyecto} />}
        {pestana === 'bitacora' && <PestanaBitacora datos={datos} proyecto={proyecto} />}
      </section>
    </>
  )
}

type PestanaAmbitosProps = {
  datos: DatosPanel
  setDatos: Dispatch<SetStateAction<DatosPanel>>
  proyecto: string
  registrar: (accion: string) => void
}

function PestanaAmbitos({ datos, setDatos, proyecto, registrar }: PestanaAmbitosProps) {
  const ambito = AMBITO_PROPIO!
  const [seleccionado, setSeleccionado] = useState<string | null>(null)
  const [formAbierto, setFormAbierto] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [nombre, setNombre] = useState('')
  const [error, setError] = useState<ErrorAmbito | null>(null)

  const ambitos = datos.ambitos.filter((a) => a.proyecto === proyecto)
  const actual = ambitos.find((a) => a.codigo === seleccionado)
  const conAcceso = personasConAcceso(datos, proyecto)
  const asignables = conAcceso.filter((p) => !veTodos(datos, p.id, proyecto))
  const ven = conAcceso.filter((p) => veTodos(datos, p.id, proyecto))

  function crear(e: FormEvent) {
    e.preventDefault()
    const cod = codigo.trim().toUpperCase()
    const problema = validarAmbitoNuevo(datos, proyecto, cod, nombre)
    setError(problema)
    if (problema) return
    setDatos((d) => ({
      ...d,
      ambitos: [...d.ambitos, { proyecto, codigo: cod, nombre: nombre.trim(), activo: true }],
    }))
    registrar(`Creó el ${ambito.singular} «${nombre.trim()}» (${cod})`)
    setCodigo('')
    setNombre('')
    setFormAbierto(false)
    setSeleccionado(cod)
  }

  function alternarActivo(cod: string) {
    const a = ambitos.find((x) => x.codigo === cod)
    if (!a) return
    setDatos((d) => ({
      ...d,
      ambitos: d.ambitos.map((x) =>
        x.proyecto === proyecto && x.codigo === cod ? { ...x, activo: !x.activo } : x,
      ),
    }))
    registrar(`${a.activo ? 'Desactivó' : 'Reactivó'} el ${ambito.singular} «${a.nombre}»`)
  }

  function alternarAsignacion(personaId: string, nombrePersona: string) {
    if (!actual) return
    const ya = estaAsignada(datos, personaId, proyecto, actual.codigo)
    setDatos((d) => ({
      ...d,
      asignaciones: ya
        ? d.asignaciones.filter(
            (x) => !(x.proyecto === proyecto && x.ambito === actual.codigo && x.personaId === personaId),
          )
        : [...d.asignaciones, { proyecto, ambito: actual.codigo, personaId }],
    }))
    registrar(
      ya
        ? `Quitó a ${nombrePersona} del ${ambito.singular} «${actual.nombre}»`
        : `Asignó a ${nombrePersona} al ${ambito.singular} «${actual.nombre}»`,
    )
  }

  return (
    <div className="adm-pila">
      <div className="adm-barra">
        <p className="adm-ayuda">
          Quien no tiene el permiso de ver todos ve solo los {ambito.plural} que le asignes aquí.
        </p>
        <button
          type="button"
          className="adm-btn adm-btn--primario"
          aria-expanded={formAbierto}
          onClick={() => setFormAbierto((v) => !v)}
        >
          {formAbierto ? 'Cancelar' : `Nuevo ${ambito.singular}`}
        </button>
      </div>

      {formAbierto && (
        <form className="adm-tarjeta adm-form" onSubmit={crear} noValidate>
          <label className="adm-campo">
            <span>Código</span>
            <input
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              placeholder="OBRA-NORTE"
              aria-invalid={error?.campo === 'codigo'}
              aria-describedby={error?.campo === 'codigo' ? 'adm-error-codigo' : undefined}
            />
            {error?.campo === 'codigo' && (
              <small id="adm-error-codigo" className="adm-error">{error.mensaje}</small>
            )}
          </label>
          <label className="adm-campo">
            <span>Nombre</span>
            <input
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              aria-invalid={error?.campo === 'nombre'}
              aria-describedby={error?.campo === 'nombre' ? 'adm-error-nombre' : undefined}
            />
            {error?.campo === 'nombre' && (
              <small id="adm-error-nombre" className="adm-error">{error.mensaje}</small>
            )}
          </label>
          <button type="submit" className="adm-btn adm-btn--primario">
            Crear {ambito.singular}
          </button>
        </form>
      )}

      <div className="adm-tabla-wrap">
        <table className="adm-tabla">
          <thead>
            <tr>
              <th>Código</th>
              <th>Nombre</th>
              <th className="num">Personas asignadas</th>
              <th>Estado</th>
              <th><span className="adm-oculto">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            {ambitos.length === 0 && (
              <tr>
                <td colSpan={5} className="adm-tenue">
                  Este proyecto todavía no tiene {ambito.plural}.
                </td>
              </tr>
            )}
            {ambitos.map((a) => {
              const n = datos.asignaciones.filter(
                (x) =>
                  x.proyecto === proyecto &&
                  x.ambito === a.codigo &&
                  accesoEnProyecto(datos, x.personaId, proyecto),
              ).length
              return (
                <tr key={a.codigo} className={seleccionado === a.codigo ? 'adm-fila-activa' : undefined}>
                  <td className="mono">{a.codigo}</td>
                  <td className="principal">{a.nombre}</td>
                  <td className="num">{n}</td>
                  <td>
                    <span className={`adm-tag ${a.activo ? 'adm-tag--ok' : 'adm-tag--neutro'}`}>
                      {a.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="adm-acciones">
                    <button
                      type="button"
                      className="adm-btn adm-btn--secundario"
                      onClick={() => setSeleccionado(a.codigo)}
                    >
                      Asignar personas
                    </button>
                    <button
                      type="button"
                      className="adm-btn adm-btn--fantasma"
                      onClick={() => alternarActivo(a.codigo)}
                    >
                      {a.activo ? 'Desactivar' : 'Reactivar'}
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {actual && (
        <section className="adm-tarjeta" aria-labelledby="adm-asignar-titulo">
          <h2 id="adm-asignar-titulo">Personas en «{actual.nombre}»</h2>
          {!actual.activo && (
            <p className="adm-aviso">
              Este {ambito.singular} está inactivo: nadie lo ve. Reactívalo para cambiar sus personas.
            </p>
          )}
          {asignables.length === 0 ? (
            <p className="adm-tenue">No hay personas a quienes asignarlo en este proyecto.</p>
          ) : (
            <ul className="adm-lista">
              {asignables.map((p) => (
                <li key={p.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={estaAsignada(datos, p.id, proyecto, actual.codigo)}
                      disabled={!actual.activo}
                      onChange={() => alternarAsignacion(p.id, p.nombre)}
                    />
                    <span>
                      {p.nombre} <span className="adm-tenue">· {p.cargo}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {ven.length > 0 && (
            <p className="adm-ayuda">
              Ven todos los {ambito.plural} por su rol en el Shell, sin asignación:{' '}
              {ven
                .map((p) => `${p.nombre} (${accesoEnProyecto(datos, p.id, proyecto)?.rol})`)
                .join(', ')}
              .
            </p>
          )}
        </section>
      )}
    </div>
  )
}

function PestanaAcceso({ datos, proyecto }: { datos: DatosPanel; proyecto: string }) {
  const personas = personasConAcceso(datos, proyecto)
  return (
    <div className="adm-pila">
      <p className="adm-ayuda">
        Solo aparecen las personas que el Shell deja entrar a {APP.nombre} en {proyecto}. Los roles
        se cambian en la consola de accesos del Shell; aquí solo se reparten
        {AMBITO_PROPIO ? ` los ${AMBITO_PROPIO.plural}` : ' los ámbitos propios'}.
      </p>
      <div className="adm-tabla-wrap">
        <table className="adm-tabla">
          <thead>
            <tr>
              <th>Persona</th>
              <th>Cargo</th>
              <th>Rol en el Shell</th>
              {AMBITO_PROPIO && <th>{mayuscula(AMBITO_PROPIO.plural)} que ve</th>}
            </tr>
          </thead>
          <tbody>
            {personas.map((p) => {
              const acceso = accesoEnProyecto(datos, p.id, proyecto)!
              const visibles = ambitosVisibles(datos, p.id, proyecto)
              return (
                <tr key={p.id}>
                  <td className="principal">{p.nombre}</td>
                  <td>{p.cargo}</td>
                  <td>
                    {acceso.rol} <span className="adm-tenue">· {ORIGEN[acceso.origen]}</span>
                  </td>
                  {AMBITO_PROPIO && (
                    <td>
                      {veTodos(datos, p.id, proyecto) ? (
                        <span className="adm-tag adm-tag--info">Todos, por su rol</span>
                      ) : visibles.length === 0 ? (
                        <span className="adm-tag adm-tag--alerta">Ninguno todavía</span>
                      ) : (
                        visibles.map((a) => a.nombre).join(', ')
                      )}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function PestanaBitacora({ datos, proyecto }: { datos: DatosPanel; proyecto: string }) {
  const entradas = datos.bitacora
    .filter((b) => b.proyecto === proyecto)
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
  if (entradas.length === 0) {
    return <p className="adm-tenue">Todavía no hay cambios en este proyecto.</p>
  }
  return (
    <ol className="adm-bitacora">
      {entradas.map((b, i) => (
        <li key={`${b.fecha}-${i}`}>
          <time dateTime={b.fecha}>{fechaCorta(b.fecha)}</time>
          <span>
            <strong>{b.quien}</strong> · {b.accion}
          </span>
        </li>
      ))}
    </ol>
  )
}
