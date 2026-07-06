import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { hasToken } from '../../api/tokenStorage'

interface ProtectedRouteProps {
  children: ReactNode
}

/**
 * Route Guard (Context.md §8.5 / SpecAuth.md §7).
 *
 * Verifica si existe un token persistido (`hasToken()`, Token Storage —
 * SpecHttp.md §2) para decidir si renderiza las rutas protegidas o
 * redirige a `/login`. Esto es lo que hace que la sesión persista al
 * cerrar y reabrir el navegador (criterio de aceptación de TF-3).
 */
function ProtectedRoute({ children }: ProtectedRouteProps) {
  if (!hasToken()) {
    return <Navigate to="/login" replace />
  }

  return children
}

export default ProtectedRoute
