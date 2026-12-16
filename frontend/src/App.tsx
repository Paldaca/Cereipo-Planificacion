import { useCallback, useEffect, useMemo, useState } from 'react'
import { useCereipoEmbed } from '@cereipo/embed'

import PanelAdministracion from './administracion/PanelAdministracion'
import { proyectoDeRuta, rutaPanel } from './administracion/configuracion'
import NavegacionDemo, { type VistaPlanificacion } from './components/NavegacionDemo'
import {
  CORTES_INICIALES,
  ESTADOS_FEED_INICIALES,
  PRODUCTOS_INICIALES,
  PROYECTOS_DEMO,
  REGLAS_INICIALES,
  VERSIONES_INICIALES,
  type CorteVerificadoDemo,
  type EstadoFeedEntidad,
  type HitoPlanificadoDemo,
  type ModoFuente,
  type ProductoDemo,
  type ReglaAvanceDemo,
  type RolDemo,
  type VersionLineaBaseDemo,
} from './datosDemo'
import { contenedorActual, useEstadoApp } from './estadoApp'
import DashboardPage from './pages/DashboardPage'
import FuenteDocumentalPage from './pages/FuenteDocumentalPage'
import LineaBasePage from './pages/LineaBasePage'

function parsearVista(pathname: string): {
  vista: VistaPlanificacion
  proyectoRuta: string | null
} {
  if (proyectoDeRuta(pathname) !== null) {
    return { vista: 'administracion', proyectoRuta: proyectoDeRuta(pathname) || null }
  }
  const match = pathname.match(/^\/proyectos\/([^/]+)\/(dashboard|programacion|fuente-documental)\/?$/)
  if (match) {
    return {
      vista: match[2] as VistaPlanificacion,
      proyectoRuta: decodeURIComponent(match[1]),
    }
  }
  return { vista: 'dashboard', proyectoRuta: null }
}

function construirRuta(vista: VistaPlanificacion, proyecto: string): string {
  switch (vista) {
    case 'administracion':
      return rutaPanel(proyecto)
    case 'programacion':
      return `/proyectos/${encodeURIComponent(proyecto)}/programacion`
    case 'fuente-documental':
      return `/proyectos/${encodeURIComponent(proyecto)}/fuente-documental`
    case 'dashboard':
    default:
      return `/proyectos/${encodeURIComponent(proyecto)}/dashboard`
  }
}

export default function App() {
  const [ruta, setRuta] = useState(() => window.location.pathname)
  const [proyectoContexto, setProyectoContexto] = useState<string | null>(null)
  const { salud: carga, identidad } = useEstadoApp()
  const contenedor = useMemo(contenedorActual, [])

  // Estado interactivo del prototipo F12 con números demo
  // (sin selectores en el topbar: valores fijos hasta la Etapa 4)
  const [rolDemo] = useState<RolDemo>('planificador')
  const [modoFuente] = useState<ModoFuente>('mixto')
  const [productos, setProductos] = useState<ProductoDemo[]>(PRODUCTOS_INICIALES)
  const [versiones, setVersiones] = useState<VersionLineaBaseDemo[]>(VERSIONES_INICIALES)
  const [reglas, setReglas] = useState<Record<string, ReglaAvanceDemo>>(REGLAS_INICIALES)
  const [estadosFeed, setEstadosFeed] = useState<EstadoFeedEntidad[]>(ESTADOS_FEED_INICIALES)
  const [cortes, setCortes] = useState<CorteVerificadoDemo[]>(CORTES_INICIALES)
  const [codigoPreseleccionadoLB, setCodigoPreseleccionadoLB] = useState<string | null>(null)
  const [avisoToast, setAvisoToast] = useState<string | null>(null)

  const mostrarToast = useCallback((mensaje: string) => {
    setAvisoToast(mensaje)
  }, [])

  useEffect(() => {
    if (!avisoToast) return
    const t = setTimeout(() => setAvisoToast(null), 3500)
    return () => clearTimeout(t)
  }, [avisoToast])

  useEffect(() => {
    const alNavegarHistorial = () => setRuta(window.location.pathname)
    window.addEventListener('popstate', alNavegarHistorial)
    return () => window.removeEventListener('popstate', alNavegarHistorial)
  }, [])

  const ir = useCallback((nuevaRuta: string) => {
    setRuta(nuevaRuta)
    window.history.pushState(null, '', nuevaRuta)
  }, [])

  const { vista, proyectoRuta } = useMemo(() => parsearVista(ruta), [ruta])

  const proyectoActivo = useMemo(() => {
    const candidato =
      proyectoRuta ??
      proyectoContexto ??
      (identidad.tipo === 'listo' ? identidad.yo.proyectos[0]?.codigo ?? null : null)
    return candidato || PROYECTOS_DEMO[0].codigo
  }, [proyectoRuta, proyectoContexto, identidad])

  useCereipoEmbed({
    app: 'planificacion',
    ruta,
    proyecto: proyectoActivo,
    listo: identidad.tipo !== 'cargando',
    alIrA: (nuevaRuta) => {
      ir(nuevaRuta)
      return true
    },
    alCambiarContexto: (nuevoProyecto) => {
      if (!nuevoProyecto || nuevoProyecto === proyectoActivo) return
      setProyectoContexto(nuevoProyecto)
      ir(construirRuta(vista, nuevoProyecto))
    },
  })

  const proyectosDisponibles = useMemo(() => {
    if (identidad.tipo === 'listo' && identidad.yo.proyectos.length > 0) {
      return identidad.yo.proyectos.map((p) => ({
        codigo: p.codigo,
        nombre: p.nombre,
        cliente: identidad.yo.organizacion.nombre,
        fechaCorte: PROYECTOS_DEMO[0].fechaCorte,
      }))
    }
    return PROYECTOS_DEMO
  }, [identidad])

  const proyectoInfo = useMemo(() => {
    const demo = PROYECTOS_DEMO.find((p) => p.codigo === proyectoActivo)
    if (demo) return demo
    const real =
      identidad.tipo === 'listo'
        ? identidad.yo.proyectos.find((p) => p.codigo === proyectoActivo)
        : undefined
    return {
      ...PROYECTOS_DEMO[0],
      codigo: proyectoActivo,
      nombre: real?.nombre ?? proyectoActivo,
      cliente: identidad.tipo === 'listo' ? identidad.yo.organizacion.nombre : PROYECTOS_DEMO[0].cliente,
    }
  }, [proyectoActivo, identidad])

  const productosProyecto = useMemo(() => {
    const filtrados = productos.filter((p) => p.proyecto === proyectoActivo)
    return filtrados.length > 0 ? filtrados : productos
  }, [productos, proyectoActivo])

  const versionesProyecto = useMemo(
    () => versiones.filter((v) => v.proyecto === proyectoActivo),
    [versiones, proyectoActivo],
  )

  const cortesProyecto = useMemo(
    () => cortes.filter((c) => c.proyecto === proyectoActivo),
    [cortes, proyectoActivo],
  )

  const reglaProyecto = reglas[proyectoActivo] ?? REGLAS_INICIALES['PRY-01']

  function navegarVista(destino: VistaPlanificacion) {
    ir(construirRuta(destino, proyectoActivo))
  }

  function cambiarProyecto(codigo: string) {
    setProyectoContexto(codigo)
    ir(construirRuta(vista, codigo))
  }

  function sincronizarDemo() {
    const ahora = new Date()
    const hh = String(ahora.getHours()).padStart(2, '0')
    const mm = String(ahora.getMinutes()).padStart(2, '0')
    const ss = String(ahora.getSeconds()).padStart(2, '0')
    const iso = `2026-12-10T${hh}:${mm}:${ss}`
    setEstadosFeed((prev) =>
      prev.map((item) => ({
        ...item,
        ultimaSincronizacion: iso,
      })),
    )
    mostrarToast('Feed sincronizado con Control de Documentos (modo demo).')
  }

  function guardarPlanProducto(
    productoId: string,
    horas: number,
    hitos: HitoPlanificadoDemo[],
  ) {
    setProductos((prev) =>
      prev.map((p) =>
        p.id === productoId
          ? {
              ...p,
              tieneLineaBase: true,
              horasPresupuestadas: horas,
              hitos,
              fechaCorteObjetivo: hitos[hitos.length - 1]?.fechaPlanificada ?? p.fechaCorteObjetivo,
            }
          : p,
      ),
    )
    mostrarToast('Horas e hitos guardados en la línea base. Dashboard actualizado.')
  }

  function importarLoteExcel(
    items: Array<{
      codigo: string
      horas: number
      fechaE02: string
      fechaIFR: string
      fechaIFC: string
    }>,
  ) {
    const porCodigo = new Map(items.map((i) => [i.codigo, i]))
    let aplicados = 0
    setProductos((prev) =>
      prev.map((p) => {
        const fila = porCodigo.get(p.codigo)
        if (!fila) return p
        aplicados += 1
        return {
          ...p,
          tieneLineaBase: true,
          horasPresupuestadas: fila.horas,
          fechaCorteObjetivo: fila.fechaIFC,
          hitos: [
            {
              id: `${p.id}-e02`,
              codigoHito: 'E02',
              etiqueta: 'Rev. interna',
              porcentajeObjetivo: 50,
              fechaPlanificada: fila.fechaE02,
              cumplido: p.porcentajeDocumental >= 50,
            },
            {
              id: `${p.id}-ifr`,
              codigoHito: 'IFR',
              etiqueta: 'Emitido IFR',
              porcentajeObjetivo: 80,
              fechaPlanificada: fila.fechaIFR,
              cumplido: p.porcentajeDocumental >= 80,
            },
            {
              id: `${p.id}-ifc`,
              codigoHito: 'IFC',
              etiqueta: 'Emitido IFC',
              porcentajeObjetivo: 100,
              fechaPlanificada: fila.fechaIFC,
              cumplido: p.porcentajeDocumental >= 100,
            },
          ],
        }
      }),
    )
    mostrarToast(`Importación Excel demo aplicada a ${aplicados} entregables pendientes.`)
  }

  function publicarVersion(versionId: string) {
    const ahora = new Date().toISOString().slice(0, 19)
    setVersiones((prev) =>
      prev.map((v) => {
        if (v.proyecto !== proyectoActivo) return v
        if (v.id === versionId) {
          return { ...v, estado: 'vigente', publicadaEn: ahora }
        }
        if (v.estado === 'vigente') {
          return { ...v, estado: 'historica' }
        }
        return v
      }),
    )
    mostrarToast('Nueva versión publicada como línea base vigente.')
  }

  if (identidad.tipo === 'cargando' && !proyectoRuta) {
    return (
      <div className="app-shell">
        <NavegacionDemo dentroDelShell={contenedor.dentro} />
      </div>
    )
  }

  return (
    <div className="app-shell">
      <NavegacionDemo dentroDelShell={contenedor.dentro} />

      {vista === 'dashboard' && (
        <DashboardPage
          proyecto={proyectoInfo}
          proyectos={proyectosDisponibles}
          alCambiarProyecto={(codigo) => {
            window.location.assign(construirRuta(vista, codigo))
          }}
          productos={productosProyecto}
          versiones={versionesProyecto}
          cortes={cortesProyecto}
          modoFuente={modoFuente}
          rolDemo={rolDemo}
          alSincronizarDemo={sincronizarDemo}
          alRegistrarCorte={(corte) => {
            setCortes((prev) => [corte, ...prev])
            mostrarToast(`Corte verificado §9.1 registrado (${corte.avancePonderado.toFixed(1)}%).`)
          }}
          alIrALineaBase={(codigoProducto) => {
            if (codigoProducto) setCodigoPreseleccionadoLB(codigoProducto)
            navegarVista('programacion')
          }}
          alIrAFuenteDocumental={() => navegarVista('fuente-documental')}
        />
      )}

      {vista === 'programacion' && (
        <LineaBasePage
          proyecto={proyectoInfo}
          productos={productosProyecto}
          versiones={versionesProyecto}
          regla={reglaProyecto}
          rolDemo={rolDemo}
          codigoPreseleccionado={codigoPreseleccionadoLB}
          alLimpiarPreseleccion={() => setCodigoPreseleccionadoLB(null)}
          alGuardarPlanProducto={guardarPlanProducto}
          alCrearVersion={(v) => {
            setVersiones((prev) => [v, ...prev])
            mostrarToast(`Borrador ${v.codigo} creado.`)
          }}
          alPublicarVersion={publicarVersion}
          alGuardarRegla={(nuevaRegla) => {
            setReglas((prev) => ({ ...prev, [proyectoActivo]: nuevaRegla }))
            mostrarToast('Regla de avance por hitos guardada.')
          }}
          alImportarLoteExcel={importarLoteExcel}
        />
      )}

      {vista === 'fuente-documental' && (
        <FuenteDocumentalPage
          proyecto={proyectoInfo}
          productos={productosProyecto}
          estadosFeed={estadosFeed}
          rolDemo={rolDemo}
          alSincronizar={sincronizarDemo}
          alReconciliar={() => mostrarToast('Reconciliación SHA-256 sin discrepancias.')}
          alCrearProductoManual={(nuevo) => {
            setProductos((prev) => [nuevo, ...prev])
            mostrarToast(`Entregable manual ${nuevo.codigo} agregado (D-24).`)
          }}
          alActualizarAvanceManual={(id, pct) => {
            setProductos((prev) =>
              prev.map((p) =>
                p.id === id ? { ...p, porcentajeManual: pct } : p,
              ),
            )
          }}
        />
      )}

      {vista === 'administracion' && (
        <PanelAdministracion
          proyecto={proyectoActivo}
          alCambiarProyecto={cambiarProyecto}
        />
      )}

      {/* Pie discreto con estado real del backend */}
      <footer
        style={{
          marginTop: 'auto',
          borderTop: '1px solid var(--line)',
          background: 'var(--surface)',
          padding: '10px 24px',
          fontSize: 12,
          color: 'var(--ink-400)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <span>
          Cereipo · Planificación (Prototipo interactivo F12 con datos demo; motor Etapa 4 pendiente de aprobación)
        </span>
        <span>
          Backend API (8103):{' '}
          <strong
            style={{
              color:
                carga.tipo === 'listo'
                  ? 'var(--ok-fg)'
                  : carga.tipo === 'cargando'
                    ? 'var(--ink-500)'
                    : 'var(--warn-fg)',
            }}
          >
            {carga.tipo === 'listo'
              ? `En línea (${carga.salud.estado})`
              : carga.tipo === 'cargando'
                ? 'Consultando /salud/…'
                : 'Sin respuesta en /salud/'}
          </strong>
        </span>
      </footer>

      {avisoToast && (
        <div className="toast" role="status" aria-live="polite">
          <span>{avisoToast}</span>
        </div>
      )}
    </div>
  )
}
