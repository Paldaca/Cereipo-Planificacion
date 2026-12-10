// Lo que la portada consulta al cargar: salud del backend (contratos §7) e
// identidad según el Shell (GET /api/yo/, kit cereipo-sso). Se piden una vez
// y lo comparten la franja de estado y las tarjetas.
import { useEffect, useState } from 'react'

export type Salud = {
  estado: 'ok' | 'error'
  version: string
  contrato: number
  componentes: Record<string, 'ok' | 'error'>
}

export type Yo = {
  persona: { id: string; nombre: string; correo: string }
  organizacion: { codigo: string; nombre: string }
  rol: string | null
  proyectos: { codigo: string; nombre: string; rol: string }[]
  gracia: boolean
}

export type CargaSalud = { tipo: 'cargando' } | { tipo: 'listo'; salud: Salud } | { tipo: 'sin-api' }

export type CargaIdentidad =
  | { tipo: 'cargando' }
  | { tipo: 'listo'; yo: Yo }
  | { tipo: 'sin-identidad'; error: string; estado: number }
  | { tipo: 'sin-api' }

/** Dónde se está viendo la app: dentro del Shell (iframe) o abierta directamente. */
export type Contenedor = { dentro: boolean; origen: string | null }

export function contenedorActual(): Contenedor {
  let dentro = false
  try {
    dentro = window.self !== window.top
  } catch {
    dentro = true // un padre de otro origen no deja leer `top`: está enmarcada
  }
  const ancestros = (window.location as Location & { ancestorOrigins?: DOMStringList }).ancestorOrigins
  const origen = dentro ? (ancestros?.[0] ?? (document.referrer ? new URL(document.referrer).origin : null)) : null
  return { dentro, origen }
}

export function useEstadoApp() {
  const [salud, setSalud] = useState<CargaSalud>({ tipo: 'cargando' })
  const [identidad, setIdentidad] = useState<CargaIdentidad>({ tipo: 'cargando' })

  useEffect(() => {
    // 503 también trae el cuerpo con el detalle por componente.
    fetch('/salud/')
      .then(async (r) => setSalud({ tipo: 'listo', salud: (await r.json()) as Salud }))
      .catch(() => setSalud({ tipo: 'sin-api' }))
    fetch('/api/yo/', { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then(async (r) => {
        const datos = await r.json()
        if (r.ok) setIdentidad({ tipo: 'listo', yo: datos as Yo })
        else setIdentidad({ tipo: 'sin-identidad', error: (datos as { error?: string }).error ?? 'error', estado: r.status })
      })
      .catch(() => setIdentidad({ tipo: 'sin-api' }))
  }, [])

  return { salud, identidad }
}
