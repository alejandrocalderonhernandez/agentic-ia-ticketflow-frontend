import { describe, it, expect } from 'vitest'
import type { ReactNode } from 'react'
import { renderHook, act } from '@testing-library/react'
import { AuthProvider, useAuth } from './AuthProvider'
import type { CurrentUser } from '../../api/endpoints/usersApi'

const mockUser: CurrentUser = {
  id: 'usr-001',
  name: 'Sofía',
  lastname: 'Hernández',
  email: 'sofia.hernandez@ticketflow.com',
  phone: '+525511223344',
}

function wrapper({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>
}

describe('AuthProvider / useAuth', () => {
  it('debería exponer user null e isAuthenticated false como estado inicial (SpecState.md §2)', () => {
    // Given/When: se monta el hook envuelto en AuthProvider sin ninguna acción previa
    const { result } = renderHook(() => useAuth(), { wrapper })

    // Then: el estado inicial refleja que no hay sesión
    expect(result.current.user).toBeNull()
    expect(result.current.isAuthenticated).toBe(false)
  })

  it('debería poblar user y derivar isAuthenticated true al invocar setUser con un usuario', () => {
    // Given: el hook montado con su estado inicial
    const { result } = renderHook(() => useAuth(), { wrapper })

    // When: se invoca setUser con un usuario válido
    act(() => {
      result.current.setUser(mockUser)
    })

    // Then: el slice auth queda poblado y isAuthenticated se deriva a true
    expect(result.current.user).toEqual(mockUser)
    expect(result.current.isAuthenticated).toBe(true)
  })

  it('debería volver a user null e isAuthenticated false al invocar resetUser', () => {
    // Given: un usuario ya autenticado en el contexto
    const { result } = renderHook(() => useAuth(), { wrapper })
    act(() => {
      result.current.setUser(mockUser)
    })
    expect(result.current.isAuthenticated).toBe(true)

    // When: se invoca resetUser (ej. al cerrar sesión)
    act(() => {
      result.current.resetUser()
    })

    // Then: el slice auth vuelve a su estado no autenticado
    expect(result.current.user).toBeNull()
    expect(result.current.isAuthenticated).toBe(false)
  })

  it('debería invocar setUser con null para vaciar explícitamente el usuario', () => {
    // Given: un usuario ya autenticado
    const { result } = renderHook(() => useAuth(), { wrapper })
    act(() => {
      result.current.setUser(mockUser)
    })

    // When: se invoca setUser(null) directamente
    act(() => {
      result.current.setUser(null)
    })

    // Then: el usuario queda vacío y la sesión deja de estar autenticada
    expect(result.current.user).toBeNull()
    expect(result.current.isAuthenticated).toBe(false)
  })

  it('debería retornar el valor por defecto "no-op" cuando useAuth se usa fuera de AuthProvider, sin lanzar error', () => {
    // Given/When: se monta el hook sin envolverlo en <AuthProvider>
    const { result } = renderHook(() => useAuth())

    // Then: retorna el contexto por defecto, sin romper el árbol
    expect(result.current.user).toBeNull()
    expect(result.current.isAuthenticated).toBe(false)
    expect(() => result.current.setUser(mockUser)).not.toThrow()
    expect(() => result.current.resetUser()).not.toThrow()
  })
})
