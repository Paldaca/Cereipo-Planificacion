import { useCallback, useEffect, useMemo, useState } from 'react'
import { useCereipoEmbed } from '@cereipo/embed'

import PanelAdministracion from './administracion/PanelAdministracion'
import { proyectoDeRuta, rutaPanel } from './administracion/configuracion'
import { contenedorActual, useEstadoApp } from './estadoApp'
import FranjaEstado from './FranjaEstado'
import TarjetaIdentidad from './TarjetaIdentidad'

// Rutas sin enrutador: la plantilla solo tiene dos pantallas. Una app que
// crezca agrega React Router y conserva estas rutas.
export default function App() {
  const [ruta, setRuta] = useState(() => window.location.pathname)
  const [proyectoContexto, setProyectoContexto] = useState<string | null>(null)
  const { salud: carga, identidad } = useEstadoApp()

  useEffect(() => {
    const alVolver = () => setRuta(window.location.pathname)
    window.addEventListener('popstate', alVolver)
    return () => window.removeEventListener('popstate', alVolver)
  }, [])

  const ir = useCallback((destino: string) => {
    const limpia = destino.startsWith('/') ? destino : `/${destino}`
    if (window.location.pathname !== limpia) {
      window.history.pushState(null, '', limpia)
    }
    setRuta(limpia)
  }, [])

  const proyectoPanel = proyectoDeRuta(ruta)
  const proyectoActivo =
    (proyectoPanel || null) ??
    proyectoContexto ??
    (identidad.tipo === 'listo' ? identidad.yo.proyectos[0]?.codigo ?? null : null)

  const { notificarSesionVencida, notificarSinAcceso } = useCereipoEmbed({
    app: 'planificacion',
    ruta,
    proyecto: proyectoActivo,
    listo: identidad.tipo !== 'cargando',
    alIrA: (nuevaRuta) => {
      ir(nuevaRuta)
      return true
    },
    alCambiarContexto: (nuevoProyecto) => {
      if (!nuevoProyecto) return
      setProyectoContexto(nuevoProyecto)
      if (proyectoDeRuta(ruta) !== null) {
        ir(rutaPanel(nuevoProyecto))
      }
    },
  })

  useEffect(() => {
    if (identidad.tipo !== 'sin-identidad') return
    if (identidad.error === 'sin-acceso') notificarSinAcceso()
    else if (identidad.error === 'sin-sesion' || identidad.error === 'sesion-vencida') {
      notificarSesionVencida()
    }
  }, [identidad, notificarSesionVencida, notificarSinAcceso])

  if (proyectoPanel !== null) {
    return (
      <PanelAdministracion
        proyecto={proyectoPanel || null}
        alCambiarProyecto={(p) => ir(rutaPanel(p))}
      />
    )
  }
  return <Inicio irAlPanel={() => ir(rutaPanel(proyectoActivo))} carga={carga} identidad={identidad} />
}

function Inicio({
  irAlPanel,
  carga,
  identidad,
}: {
  irAlPanel: () => void
  carga: ReturnType<typeof useEstadoApp>['salud']
  identidad: ReturnType<typeof useEstadoApp>['identidad']
}) {
  const contenedor = useMemo(contenedorActual, [])

  return (
    <main className="pagina">
      {identidad.tipo === 'listo' ? (
        <section className="tarjeta bienvenida aparecer" aria-live="polite">
          <span className="bienvenida-etiqueta">
            {contenedor.dentro ? 'Dentro del Shell · iframe activo' : 'Sesión única verificada'}
          </span>
          <h1>Bienvenido, {identidad.yo.persona.nombre}</h1>
          <p className="tenue">
            Has iniciado sesión correctamente en <strong>Cereipo · Planificación</strong> como{' '}
            <strong>{identidad.yo.persona.correo}</strong> en la organización{' '}
            <strong>{identidad.yo.organizacion.nombre}</strong>
            {identidad.yo.rol ? ` (rol: ${identidad.yo.rol})` : ''}.
          </p>
        </section>
      ) : (
        <>
          <h1>Cereipo · Planificación</h1>
          <p className="tenue">
            Línea base por producto, horas, hitos y dashboard de avance ponderado integrado
            con Control de Documentos.
          </p>
        </>
      )}

      <FranjaEstado salud={carga} identidad={identidad} />

      <section className="tarjeta aparecer" aria-live="polite" aria-busy={carga.tipo === 'cargando'}>
        <h2>Salud del backend</h2>
        {carga.tipo === 'cargando' && (
          <div aria-label="Consultando /salud/">
            <span className="esqueleto esqueleto-linea ancho-50" />
            <span className="esqueleto esqueleto-linea ancho-70" />
          </div>
        )}
        {carga.tipo === 'sin-api' && (
          <p className="error">
            El backend no responde. Levántalo con <code>iniciar.ps1</code> del Shell.
          </p>
        )}
        {carga.tipo === 'listo' && (
          <ul>
            <li>
              Estado: <strong className={carga.salud.estado}>{carga.salud.estado}</strong>
            </li>
            {Object.entries(carga.salud.componentes).map(([nombre, estado]) => (
              <li key={nombre}>
                {nombre}: <span className={estado}>{estado}</span>
              </li>
            ))}
            <li className="tenue">
              Versión {carga.salud.version} · contrato v{carga.salud.contrato}
            </li>
          </ul>
        )}
      </section>

      <TarjetaIdentidad estado={identidad} />

      <section className="tarjeta aparecer">
        <h2>Panel de administración</h2>
        <p className="tenue">
          Obligatorio en toda app de la suite (D-42). Hoy es un prototipo con datos de ejemplo.
        </p>
        <a
          href={rutaPanel(null)}
          onClick={(e) => {
            e.preventDefault()
            irAlPanel()
          }}
        >
          Abrir el panel
        </a>
      </section>
    </main>
  )
}
