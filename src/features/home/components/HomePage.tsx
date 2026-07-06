/**
 * Pantalla de Home / Menú (/home).
 *
 * TF-1: placeholder inicial. TF-3 (SpecAuth.md §3) añade únicamente el
 * botón de Logout en la sección inferior del sidebar. El resto del
 * sidebar de navegación y GET /users/me quedan pendientes para el
 * ticket de la feature home.
 */
import { useLogout } from '../../auth/hooks/useLogout'
import './HomePage.css'

function HomePage() {
  const { handleLogout, isLoggingOut } = useLogout()

  return (
    <div className="home-page">
      <aside className="home-sidebar">
        <div>
          <h1>Home</h1>
        </div>

        <button
          type="button"
          className="home-logout-button"
          onClick={handleLogout}
          disabled={isLoggingOut}
        >
          {isLoggingOut ? 'Signing out...' : 'Logout'}
        </button>
      </aside>
    </div>
  )
}

export default HomePage
