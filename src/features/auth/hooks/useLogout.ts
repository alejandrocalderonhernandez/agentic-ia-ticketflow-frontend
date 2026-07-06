/**
 * Hook de logout (SpecAuth.md §3).
 *
 * Encapsula la regla de negocio del flujo de logout: llama a
 * `POST /auth/logout` y, en éxito, invoca `clearToken()` y redirige a
 * `/login`. El caso de error `401` ya lo cubre el response interceptor
 * global de `httpClient.ts` (clearToken + redirect automático), por lo
 * que este hook no duplica esa lógica — solo evita que el error quede
 * sin capturar en la consola.
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { logout } from '../../../api/endpoints/authApi'
import { clearToken } from '../../../api/tokenStorage'

export function useLogout() {
  const navigate = useNavigate()
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  async function handleLogout(): Promise<void> {
    setIsLoggingOut(true)

    try {
      await logout()
      clearToken()
      navigate('/login', { replace: true })
    } catch {
      // El 401 ya es manejado por el interceptor global (clearToken +
      // redirect a /login) — el estado final es el mismo que en éxito.
    } finally {
      setIsLoggingOut(false)
    }
  }

  return { handleLogout, isLoggingOut }
}
