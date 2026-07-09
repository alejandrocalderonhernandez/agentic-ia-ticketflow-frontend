/**
 * Footer del layout de `/home`, `/buy` y `/bookings` (FIX-2).
 *
 * TicketFlow todavía no tiene redes sociales reales — los íconos son
 * puramente representativos (badges circulares con la inicial de cada
 * red, mismo patrón visual que el avatar de usuario del sidebar,
 * `.nav-shell-user-avatar`), sin `href` (no navegan a ningún sitio) y con
 * `aria-disabled` para no anunciarlos como enlaces funcionales a lectores
 * de pantalla.
 *
 * lucide-react (la librería de íconos de FIX-2) no incluye logos de marca
 * (Facebook/Instagram/X/LinkedIn fueron removidos del paquete) — por eso
 * se usa esta representación de iniciales en vez de sumar una segunda
 * librería solo para 4 logos.
 */
import './Footer.css'

const SOCIAL_PLACEHOLDERS = [
  { id: 'facebook', label: 'Facebook', initial: 'f' },
  { id: 'instagram', label: 'Instagram', initial: 'IG' },
  { id: 'twitter', label: 'Twitter / X', initial: 'X' },
  { id: 'linkedin', label: 'LinkedIn', initial: 'in' },
]

function Footer() {
  return (
    <footer className="app-footer">
      <span className="app-footer-copy">
        © {new Date().getFullYear()} TicketFlow. Todos los derechos reservados.
      </span>

      <div className="app-footer-social" aria-label="Redes sociales (próximamente)">
        {SOCIAL_PLACEHOLDERS.map(({ id, label, initial }) => (
          <a
            key={id}
            className="app-footer-social-link"
            aria-disabled="true"
            aria-label={label}
            title={label}
            data-testid={`footer-social-${id}-link`}
          >
            {initial}
          </a>
        ))}
      </div>
    </footer>
  )
}

export default Footer
