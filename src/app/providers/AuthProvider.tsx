/**
 * Slice `auth` (SpecState.md §2), implementado como React Context.
 *
 * Campos fijados por SpecState.md §2: `user`, `isAuthenticated`
 * (`isAuthenticated` se deriva de `user`, sin duplicar la fuente de verdad
 * del Route Guard — `hasToken()` sigue siendo la única función que decide
 * si una ruta protegida se renderiza, ver `src/shared/layout/ProtectedRoute.tsx`
 * y SpecLayout.md §1/§4).
 *
 * Quién lo consume (SpecState.md §2 / SpecLayout.md §1):
 * - El sidebar de Home, para mostrar nombre/email del usuario tras
 *   `GET /users/me` (poblado por `useCurrentUserProfile`, no por este
 *   archivo — este Provider solo expone el estado y los setters).
 * - El flujo de logout (`useLogout`), para resetear `user` a `null` al
 *   cerrar sesión (SpecState.md §2.1: `autenticado -> no_autenticado`).
 *
 * Nota de diseño: el contexto se inicializa con un valor por defecto "no-op"
 * (en vez de lanzar un error si se usa fuera de `<AuthProvider>`) para que
 * hooks que lo consumen opcionalmente (ej. `useLogout`) sigan funcionando
 * de forma segura incluso si, en algún test o entrada temprana del árbol,
 * el Provider todavía no envuelve al consumidor. En producción,
 * `AuthProvider` siempre envuelve `<AppRouter />` desde `src/app/App.tsx`.
 */
import { createContext, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { CurrentUser } from '../../api/endpoints/usersApi'

export interface AuthContextValue {
  user: CurrentUser | null
  isAuthenticated: boolean
  setUser: (user: CurrentUser | null) => void
  resetUser: () => void
}

const defaultAuthContextValue: AuthContextValue = {
  user: null,
  isAuthenticated: false,
  setUser: () => {},
  resetUser: () => {},
}

const AuthContext = createContext<AuthContextValue>(defaultAuthContextValue)

interface AuthProviderProps {
  children: ReactNode
}

/**
 * Provee el slice `auth` a todo el árbol de la aplicación.
 */
export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<CurrentUser | null>(null)

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      setUser,
      resetUser: () => setUser(null),
    }),
    [user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/**
 * Hook de acceso al slice `auth` (SpecState.md §2).
 */
export function useAuth(): AuthContextValue {
  return useContext(AuthContext)
}
