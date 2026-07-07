/**
 * Layout Shell — Estructura visual del sidebar/nav inferior de Home
 * (SpecLayout.md §1, §2, §3).
 *
 * Puramente presentacional: no conoce autenticación (`hasToken()`), no hace
 * fetch de datos y no calcula por sí mismo qué ruta está activa. Recibe
 * todo lo que necesita renderizar como props:
 * - `navItems`: la lista de items de navegación (SpecLayout.md §2).
 * - `activeId`: cuál de esos items está activo, ya resuelto por
 *   `useActiveNavItem` (SpecLayout.md §1, "Estado de navegación activa").
 * - `user`: los datos de perfil ya resueltos por `useCurrentUserProfile`
 *   (SpecLayout.md §1, "Perfil de sesión").
 * - `onLogout` / `isLoggingOut`: delegados a `useLogout` (SpecAuth.md §3).
 *
 * Breakpoint (SpecLayout.md §3): un único punto de corte a 1024px resuelto
 * enteramente vía CSS (`NavShell.css`) — sidebar fijo en Desktop (>1024px),
 * navegación superior/inferior en Mobile y Tablet (<=1024px). Este
 * componente no usa JS para decidir el breakpoint.
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { LogOut, Ticket } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { CurrentUser } from '../../api/endpoints/usersApi'
import Footer from './Footer'
import './NavShell.css'

export interface NavItem {
  id: string
  label: string
  icon: LucideIcon
  /** Ruta a la que navega. Ausente si el item está deshabilitado. */
  to?: string
  disabled?: boolean
  /** Texto del badge (ej. "Soon") para items deshabilitados. */
  badge?: string
}

interface NavShellProps {
  navItems: NavItem[]
  activeId: string | null
  user: CurrentUser | null
  onLogout: () => void
  isLoggingOut: boolean
  children: ReactNode
}

/**
 * Renderiza la lista de nav items. Se reutiliza tanto para el sidebar
 * (Desktop) como para la navegación inferior (Mobile/Tablet) porque ambos
 * muestran los mismos 4 items (SpecLayout.md §2) — solo cambia su
 * disposición visual vía CSS.
 */
function NavItemsList({
  navItems,
  activeId,
}: Pick<NavShellProps, 'navItems' | 'activeId'>) {
  return (
    <>
      {navItems.map((item) => {
        const isActive = item.id === activeId
        const Icon = item.icon

        if (item.disabled || !item.to) {
          return (
            <span
              key={item.id}
              className="nav-shell-item nav-shell-item-disabled"
              aria-disabled="true"
            >
              <Icon className="nav-shell-item-icon" aria-hidden="true" />
              <span className="nav-shell-item-label">{item.label}</span>
              {item.badge && (
                <span className="nav-shell-badge">{item.badge}</span>
              )}
            </span>
          )
        }

        return (
          <Link
            key={item.id}
            to={item.to}
            className={
              isActive
                ? 'nav-shell-item nav-shell-item-active'
                : 'nav-shell-item'
            }
            aria-current={isActive ? 'page' : undefined}
          >
            <Icon className="nav-shell-item-icon" aria-hidden="true" />
            <span className="nav-shell-item-label">{item.label}</span>
          </Link>
        )
      })}
    </>
  )
}

/**
 * Sección inferior del sidebar/topbar: avatar/nombre/email del usuario
 * (SpecLayout.md §2, punto 3) + botón de Logout.
 */
function NavProfile({
  user,
  onLogout,
  isLoggingOut,
}: Pick<NavShellProps, 'user' | 'onLogout' | 'isLoggingOut'>) {
  return (
    <div className="nav-shell-profile">
      {user && (
        <div className="nav-shell-user">
          <span className="nav-shell-user-avatar" aria-hidden="true">
            {user.name.charAt(0).toUpperCase()}
          </span>
          <span className="nav-shell-user-info">
            <span className="nav-shell-user-name">
              {user.name} {user.lastname}
            </span>
            <span className="nav-shell-user-email">{user.email}</span>
          </span>
        </div>
      )}
      <button
        type="button"
        className="nav-shell-logout"
        onClick={onLogout}
        disabled={isLoggingOut}
      >
        <LogOut className="nav-shell-logout-icon" aria-hidden="true" />
        {isLoggingOut ? 'Signing out...' : 'Logout'}
      </button>
    </div>
  )
}

function NavShell({
  navItems,
  activeId,
  user,
  onLogout,
  isLoggingOut,
  children,
}: NavShellProps) {
  return (
    <div className="nav-shell">
      <aside className="nav-shell-sidebar">
        <div className="nav-shell-logo">
          <Ticket className="nav-shell-logo-icon" aria-hidden="true" /> TicketFlow
        </div>

        <nav className="nav-shell-nav">
          <NavItemsList navItems={navItems} activeId={activeId} />
        </nav>

        <NavProfile
          user={user}
          onLogout={onLogout}
          isLoggingOut={isLoggingOut}
        />
      </aside>

      <header className="nav-shell-topbar">
        <div className="nav-shell-logo">
          <Ticket className="nav-shell-logo-icon" aria-hidden="true" /> TicketFlow
        </div>
        <NavProfile
          user={user}
          onLogout={onLogout}
          isLoggingOut={isLoggingOut}
        />
      </header>

      <main className="nav-shell-content">
        {children}
        <Footer />
      </main>

      <nav className="nav-shell-bottomnav">
        <NavItemsList navItems={navItems} activeId={activeId} />
      </nav>
    </div>
  )
}

export default NavShell
