import {
  PROYECTOS_DEMO,
  type ModoFuente,
  type RolDemo,
} from '../datosDemo'
import {
  IconBarChart,
  IconRefresh,
  IconSettings,
  IconSliders,
} from './Iconos'

export type VistaPlanificacion =
  | 'dashboard'
  | 'programacion'
  | 'fuente-documental'
  | 'administracion'

interface Props {
  vistaActual: VistaPlanificacion
  proyectoActual: string
  rolDemo: RolDemo
  modoFuente: ModoFuente
  dentroDelShell: boolean
  alNavegar: (vista: VistaPlanificacion) => void
  alCambiarProyecto: (codigo: string) => void
  alCambiarRol: (rol: RolDemo) => void
  alCambiarModo: (modo: ModoFuente) => void
}

export default function NavegacionDemo({
  vistaActual,
  proyectoActual,
  rolDemo,
  modoFuente,
  dentroDelShell,
  alNavegar,
  alCambiarProyecto,
  alCambiarRol,
  alCambiarModo,
}: Props) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand-wrap">
          <div className="brand-mark" aria-hidden="true">
            P
          </div>
          <div className="brand-title">
            <strong>Cereipo · Planificación</strong>
            <span>
              {dentroDelShell ? 'Embebido en Shell · Prototipo F12' : 'Vista previa interactiva · Datos demo F12'}
            </span>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Vistas de Planificación">
          <button
            type="button"
            className={`nav-tab ${vistaActual === 'dashboard' ? 'is-active' : ''}`}
            onClick={() => alNavegar('dashboard')}
          >
            <IconBarChart size={15} />
            Dashboard
          </button>
          <button
            type="button"
            className={`nav-tab ${vistaActual === 'programacion' ? 'is-active' : ''}`}
            onClick={() => alNavegar('programacion')}
          >
            <IconSliders size={15} />
            Línea base
          </button>
          <button
            type="button"
            className={`nav-tab ${vistaActual === 'fuente-documental' ? 'is-active' : ''}`}
            onClick={() => alNavegar('fuente-documental')}
          >
            <IconRefresh size={15} />
            Fuente documental
          </button>
          <button
            type="button"
            className={`nav-tab ${vistaActual === 'administracion' ? 'is-active' : ''}`}
            onClick={() => alNavegar('administracion')}
          >
            <IconSettings size={15} />
            Administración
          </button>
        </nav>

        <div className="demo-controls">
          <span className="demo-pill-badge" title="Interfaz interactiva con números demo antes de Etapa 4">
            MODO DEMO
          </span>

          <select
            aria-label="Proyecto activo"
            className="select-compact"
            value={proyectoActual}
            onChange={(e) => alCambiarProyecto(e.target.value)}
          >
            {PROYECTOS_DEMO.map((p) => (
              <option key={p.codigo} value={p.codigo}>
                {p.codigo} · {p.nombre.split('·')[0].trim()}
              </option>
            ))}
          </select>

          <select
            aria-label="Rol simulado"
            className="select-compact"
            value={rolDemo}
            onChange={(e) => alCambiarRol(e.target.value as RolDemo)}
          >
            <option value="planificador">Rol: Planificador</option>
            <option value="gerente-proyecto">Rol: Gerente de proyecto</option>
          </select>

          <select
            aria-label="Modo de fuente de avance"
            className="select-compact"
            value={modoFuente}
            onChange={(e) => alCambiarModo(e.target.value as ModoFuente)}
          >
            <option value="mixto">Fuente: Mixto (Feed + Manual)</option>
            <option value="documental">Fuente: Solo Documental</option>
            <option value="manual">Fuente: Respaldo Manual (D-24)</option>
          </select>
        </div>
      </div>
    </header>
  )
}
