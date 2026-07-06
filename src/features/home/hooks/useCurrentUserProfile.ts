/**
 * Perfil de sesión (data-fetching) — SpecLayout.md §1, §5.
 *
 * Al montar `/home`, llama a `GET /users/me` (ya implementado en
 * `getCurrentUser()`, `src/api/endpoints/usersApi.ts`) y puebla el slice
 * `auth.user` (SpecState.md §2) vía `setUser`. No decide qué layout
 * renderizar ni si la ruta está protegida — esas son responsabilidades de
 * la Estructura visual y del Route Guard, respectivamente (SpecLayout.md §1).
 */
import { useEffect } from 'react'
import { getCurrentUser } from '../../../api/endpoints/usersApi'
import { useAuth } from '../../../app/providers/AuthProvider'

export function useCurrentUserProfile(): void {
  const { setUser } = useAuth()

  useEffect(() => {
    let isCancelled = false

    async function fetchCurrentUser() {
      try {
        const currentUser = await getCurrentUser()
        if (!isCancelled) {
          setUser(currentUser)
        }
      } catch {
        // El 401 ya es manejado globalmente por el response interceptor
        // (clearToken + redirect a /login, SpecHttp.md §3.2) — este hook
        // no duplica esa lógica, solo evita dejar el error sin capturar.
      }
    }

    fetchCurrentUser()

    return () => {
      isCancelled = true
    }
  }, [setUser])
}
