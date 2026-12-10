// Quién eres según el Shell (GET /api/yo/, kit cereipo-sso): la prueba visible
// del login único. Con el SSO apagado o sin sesión del Shell explica qué falta.
// Los datos los pide la portada (estadoApp.ts).
import type { CargaIdentidad } from './estadoApp'

const TEXTOS: Record<string, string> = {
  'sin-sesion': 'No llegó la sesión del Shell. Inicia sesión en el Shell (localhost:5190) y recarga. Si el SSO está apagado (CEREIPO_SSO_ACTIVO), siempre verás esto.',
  'sesion-vencida': 'El Shell dice que tu sesión terminó. Vuelve a iniciar sesión en el Shell.',
  'sin-acceso': 'Tu cuenta no tiene rol en esta app en la organización activa. Pídelo en la consola de accesos del Shell.',
  'shell-no-disponible': 'El Shell no responde y no había una sesión previa para seguir en modo gracia.',
  'credencial-invalida': 'El Shell rechazó la credencial de la app: revisa CEREIPO_APP_SECRETO.',
}

export default function TarjetaIdentidad({ estado }: { estado: CargaIdentidad }) {
  return (
    <section className="tarjeta aparecer" aria-live="polite" aria-busy={estado.tipo === 'cargando'}>
      <h2>Tu identidad en el Shell</h2>
      {estado.tipo === 'cargando' && (
        <div aria-label="Consultando /api/yo/">
          <span className="esqueleto esqueleto-linea ancho-70" />
          <span className="esqueleto esqueleto-linea ancho-90" />
          <span className="esqueleto esqueleto-linea ancho-50" />
        </div>
      )}
      {estado.tipo === 'sin-api' && <p className="error">El backend no responde.</p>}
      {estado.tipo === 'sin-identidad' && (
        <p className="tenue">
          <strong>{estado.error}</strong> (HTTP {estado.estado}). {TEXTOS[estado.error] ?? ''}
        </p>
      )}
      {estado.tipo === 'listo' && (
        <ul>
          <li>
            <strong>{estado.yo.persona.nombre}</strong> · {estado.yo.persona.correo}
          </li>
          <li>
            Organización: {estado.yo.organizacion.nombre} · rol en la organización: {estado.yo.rol ?? 'ninguno'}
          </li>
          <li>
            Proyectos:{' '}
            {estado.yo.proyectos.length === 0 ? 'ninguno' : estado.yo.proyectos.map((p) => `${p.codigo} (${p.rol})`).join(', ')}
          </li>
          {estado.yo.gracia && <li className="error">Modo gracia: el Shell no responde, se usa tu identidad guardada.</li>}
          <li className="tenue">persona_id {estado.yo.persona.id} · sin contraseña: entraste con la sesión del Shell</li>
        </ul>
      )}
    </section>
  )
}
