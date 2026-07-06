/**
 * Estado de navegación activa — SpecLayout.md §1, §2.1, §5.
 *
 * Calcula qué nav item resaltar comparando la ruta actual contra `/buy` y
 * `/bookings` — las únicas dos rutas navegables del sidebar (Context.md
 * §5.3 / SpecLayout.md §2.1: "Explore" y "Favorites" nunca pueden estar
 * visualmente activos porque no tienen ruta real). No sabe nada de
 * autenticación ni de breakpoints — solo de la ruta actual.
 */
import { useLocation } from 'react-router-dom'

export type ActiveNavItemId = '/buy' | '/bookings' | null

const NAVIGABLE_ROUTES: ReadonlyArray<Exclude<ActiveNavItemId, null>> = [
  '/buy',
  '/bookings',
]

export function useActiveNavItem(): ActiveNavItemId {
  const location = useLocation()

  return (
    NAVIGABLE_ROUTES.find((route) => route === location.pathname) ?? null
  )
}
