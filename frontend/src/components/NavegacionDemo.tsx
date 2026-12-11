export type VistaPlanificacion =
  | 'dashboard'
  | 'programacion'
  | 'fuente-documental'
  | 'administracion'

interface Props {
  dentroDelShell: boolean
}

export default function NavegacionDemo({ dentroDelShell }: Props) {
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
      </div>
    </header>
  )
}
