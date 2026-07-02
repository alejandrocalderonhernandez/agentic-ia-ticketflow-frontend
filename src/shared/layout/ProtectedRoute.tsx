import type { ReactNode } from 'react'

interface ProtectedRouteProps {
  children: ReactNode
}

/**
 * Passthrough simple creado en TF-1 (configuración base).
 *
 * La lógica real de guard (verificar token, redirigir a /login si no
 * hay sesión) se implementa en el ticket de la feature auth
 * (Context.md §5.3 — "Route guards").
 */
function ProtectedRoute({ children }: ProtectedRouteProps) {
  return children
}

export default ProtectedRoute
