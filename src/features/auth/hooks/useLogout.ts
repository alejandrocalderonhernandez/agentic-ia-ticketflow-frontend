/**
 * Hook de logout (SpecAuth.md §3).
 *
 * Encapsula la regla de negocio del flujo de logout: llama a
 * `POST /auth/logout` y, en éxito, invoca `clearToken()` y redirige a
 * `/login`. El caso de error `401` ya lo cubre el response interceptor
 * global de `httpClient.ts` (clearToken + redirect automático), por lo
 * que este hook no duplica esa lógica — solo evita que el error quede
 * sin capturar en la consola.
 *
 * SpecState.md §2: al cerrar sesión (con éxito o con el 401 ya manejado
 * globalmente) el slice `auth` debe resetear `user` a `null`, para que si
 * el usuario vuelve a loguearse con otra cuenta no vea datos viejos en el
 * sidebar (SpecLayout.md §2). Se resetea en el bloque `finally` porque, en
 * ambos casos (éxito o 401), la sesión termina.
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { logout } from '../../../api/endpoints/authApi'
import { clearToken } from '../../../api/tokenStorage'
import { useAuth } from '../../../app/providers/AuthProvider'

export function useLogout() {
  const navigate = useNavigate()
  const { resetUser } = useAuth()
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
      resetUser()
      setIsLoggingOut(false)
    }
  }

  return { handleLogout, isLoggingOut }
}
