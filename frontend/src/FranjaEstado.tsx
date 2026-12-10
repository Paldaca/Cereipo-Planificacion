// Franja de estado de la portada: dice claramente si la app cargó, si el
// backend responde, quién eres según el Shell y si se está viendo dentro del
// Shell (iframe) o abierta directamente. Mientras carga, un indicador
// giratorio; al terminar, una entrada suave (sin animación si el sistema pide
// menos movimiento).
import { useMemo } from 'react'
import { contenedorActual } from './estadoApp'
import type { CargaIdentidad, CargaSalud } from './estadoApp'

type Paso = { clave: string; texto: string; detalle: string; estado: 'cargando' | 'ok' | 'aviso' | 'error' }

function pasoSalud(salud: CargaSalud): Paso {
  if (salud.tipo === 'cargando') return { clave: 'backend', texto: 'Backend', detalle: 'Consultando /salud/…', estado: 'cargando' }
  if (salud.tipo === 'sin-api') return { clave: 'backend', texto: 'Backend', detalle: 'No responde', estado: 'error' }
  const ok = salud.salud.estado === 'ok'
  return { clave: 'backend', texto: 'Backend', detalle: ok ? 'Base y Redis en orden' : 'Con fallas (ver la tarjeta de salud)', estado: ok ? 'ok' : 'error' }
}

function pasoIdentidad(identidad: CargaIdentidad): Paso {
  if (identidad.tipo === 'cargando') return { clave: 'identidad', texto: 'Identidad', detalle: 'Preguntando al Shell…', estado: 'cargando' }
  if (identidad.tipo === 'sin-api') return { clave: 'identidad', texto: 'Identidad', detalle: 'Sin backend', estado: 'error' }
  if (identidad.tipo === 'listo') {
    return { clave: 'identidad', texto: 'Identidad', detalle: `${identidad.yo.persona.nombre} · ${identidad.yo.organizacion.nombre}`, estado: 'ok' }
  }
  const textos: Record<string, string> = {
    'sin-sesion': 'Sin sesión del Shell',
    'sesion-vencida': 'La sesión del Shell terminó',
    'sin-acceso': 'Sin rol en esta app',
    'shell-no-disponible': 'El Shell no responde',
    'credencial-invalida': 'Credencial de la app inválida',
  }
  return { clave: 'identidad', texto: 'Identidad', detalle: textos[identidad.error] ?? identidad.error, estado: identidad.error === 'sin-acceso' || identidad.error === 'sin-sesion' ? 'aviso' : 'error' }
}

export default function FranjaEstado({ salud, identidad }: { salud: CargaSalud; identidad: CargaIdentidad }) {
  const contenedor = useMemo(contenedorActual, [])
  const pasos: Paso[] = [
    { clave: 'app', texto: 'Aplicación', detalle: 'Interfaz cargada', estado: 'ok' },
    pasoSalud(salud),
    pasoIdentidad(identidad),
    contenedor.dentro
      ? { clave: 'shell', texto: 'Dentro del Shell', detalle: contenedor.origen ? `Enmarcada en ${contenedor.origen}` : 'Enmarcada en un iframe', estado: 'ok' }
      : { clave: 'shell', texto: 'Fuera del Shell', detalle: 'Abierta directamente (el contenedor del Shell es la F4)', estado: 'aviso' },
  ]
  const cargando = pasos.some((p) => p.estado === 'cargando')
  const conError = pasos.some((p) => p.estado === 'error')
  const titulo = cargando
    ? 'Cargando la app plantilla…'
    : conError
      ? 'La app cargó, pero algo no responde'
      : contenedor.dentro
        ? 'La app plantilla cargó y se ve dentro del Shell'
        : 'La app plantilla cargó'

  return (
    <section className={`franja-estado ${cargando ? 'is-cargando' : conError ? 'is-error' : 'is-lista'}`} aria-live="polite" aria-busy={cargando}>
      <div className="franja-titulo">
        <span className="franja-icono" aria-hidden="true">
          {cargando ? <span className="girador" /> : conError ? '!' : '✓'}
        </span>
        <strong>{titulo}</strong>
      </div>
      <ul className="franja-pasos">
        {pasos.map((p, i) => (
          <li key={p.clave} className={`paso is-${p.estado}`} style={{ animationDelay: `${i * 70}ms` }}>
            <span className="paso-punto" aria-hidden="true" />
            <span>
              <b>{p.texto}</b>
              {p.estado === 'cargando' ? <span className="esqueleto esqueleto-linea" aria-label={p.detalle} /> : <small>{p.detalle}</small>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
