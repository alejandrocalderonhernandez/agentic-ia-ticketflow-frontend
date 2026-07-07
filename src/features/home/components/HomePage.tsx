/**
 * Contenedor de layout persistente de `/home`, `/buy` y `/bookings`
 * (SpecLayout.md §1, §2, §4, §5).
 *
 * Este componente compone las cuatro responsabilidades separadas del Spec
 * sin mezclarlas:
 * - Estructura visual: delegada por completo en `NavShell`
 *   (`src/shared/layout/NavShell.tsx`), puramente presentacional.
 * - Route Guard: ya resuelto en `AppRouter.tsx` vía `ProtectedRoute`
 *   (envuelve esta ruta padre una sola vez; no se duplica aquí).
 * - Perfil de sesión (data-fetching): delegada en `useCurrentUserProfile`,
 *   que llama a `GET /users/me` al montar y puebla `auth.user`.
 * - Estado de navegación activa: delegada en `useActiveNavItem`.
 *
 * TF-1/TF-3: este archivo reemplaza el placeholder previo (solo mostraba
 * el botón de Logout) — se expande aquí en vez de crear una jerarquía
 * paralela, según CLAUDE.md.
 */
import { Outlet } from 'react-router-dom'
import { Ticket, ClipboardList, Search, Heart } from 'lucide-react'
import { useAuth } from '../../../app/providers/AuthProvider'
import { useLogout } from '../../auth/hooks/useLogout'
import { useCurrentUserProfile } from '../hooks/useCurrentUserProfile'
import { useActiveNavItem } from '../hooks/useActiveNavItem'
import NavShell from '../../../shared/layout/NavShell'
import type { NavItem } from '../../../shared/layout/NavShell'

/**
 * Nav items del sidebar (SpecLayout.md §2). Solo "Buy tickets" y
 * "My tickets" son funcionales — "Explore" y "Favorites" están
 * deshabilitados con badge "Soon" porque no tienen endpoint en el backend
 * todavía (Context.md §9).
 */
const NAV_ITEMS: NavItem[] = [
  { id: '/buy', label: 'Buy tickets', icon: Ticket, to: '/buy' },
  { id: '/bookings', label: 'My tickets', icon: ClipboardList, to: '/bookings' },
  // TODO: Explore no tiene endpoint en el backend todavía (SpecLayout.md §2)
  {
    id: 'explore',
    label: 'Explore',
    icon: Search,
    disabled: true,
    badge: 'Soon',
  },
  // TODO: Favorites no tiene endpoint en el backend todavía (SpecLayout.md §2)
  {
    id: 'favorites',
    label: 'Favorites',
    icon: Heart,
    disabled: true,
    badge: 'Soon',
  },
]

function HomePage() {
  const { user } = useAuth()
  const { handleLogout, isLoggingOut } = useLogout()
  const activeId = useActiveNavItem()

  // Perfil de sesión (SpecLayout.md §1 / §5): puebla auth.user al montar.
  useCurrentUserProfile()

  return (
    <NavShell
      navItems={NAV_ITEMS}
      activeId={activeId}
      user={user}
      onLogout={handleLogout}
      isLoggingOut={isLoggingOut}
    >
      <Outlet />
    </NavShell>
  )
}

export default HomePage
