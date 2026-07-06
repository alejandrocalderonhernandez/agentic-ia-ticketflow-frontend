import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useCurrentUserProfile } from './useCurrentUserProfile'
import { getCurrentUser } from '../../../api/endpoints/usersApi'
import { useAuth } from '../../../app/providers/AuthProvider'
import type { CurrentUser } from '../../../api/endpoints/usersApi'

/**
 * getCurrentUser (GET /users/me) se mockea por completo: el hook nunca debe
 * golpear el backend real durante el test (CLAUDE.md / SpecLayout.md §1).
 */
vi.mock('../../../api/endpoints/usersApi', () => ({
  getCurrentUser: vi.fn(),
}))

/**
 * useAuth se mockea para poder espiar setUser sin depender del Provider real
 * (ya cubierto en AuthProvider.test.tsx).
 */
vi.mock('../../../app/providers/AuthProvider', () => ({
  useAuth: vi.fn(),
}))

const mockUser: CurrentUser = {
  id: 'usr-001',
  name: 'Sofía',
  lastname: 'Hernández',
  email: 'sofia.hernandez@ticketflow.com',
  phone: '+525511223344',
}

describe('useCurrentUserProfile', () => {
  const setUserMock = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    ;(useAuth as Mock).mockReturnValue({
      user: null,
      isAuthenticated: false,
      setUser: setUserMock,
      resetUser: vi.fn(),
    })
  })

  it('debería llamar a getCurrentUser al montar y poblar auth.user vía setUser cuando la petición resuelve (SpecLayout.md §1/§5)', async () => {
    // Given: GET /users/me resuelve exitosamente
    ;(getCurrentUser as Mock).mockResolvedValue(mockUser)

    // When: se monta el hook
    renderHook(() => useCurrentUserProfile())

    // Then: se invoca getCurrentUser y se puebla auth.user con el resultado
    await waitFor(() => {
      expect(getCurrentUser).toHaveBeenCalledTimes(1)
    })
    await waitFor(() => {
      expect(setUserMock).toHaveBeenCalledWith(mockUser)
    })
  })

  it('no debería llamar a setUser ni lanzar un error sin capturar cuando GET /users/me responde 401 (ya manejado por el interceptor global)', async () => {
    // Given: GET /users/me rechaza con un 401 (el interceptor global ya limpia la sesión)
    ;(getCurrentUser as Mock).mockRejectedValue({
      isAxiosError: true,
      response: { status: 401, data: { error: 'UNAUTHORIZED' } },
    })

    // When: se monta el hook
    const { result } = renderHook(() => useCurrentUserProfile())

    // Then: la petición se intenta, pero el error se captura silenciosamente sin poblar user
    await waitFor(() => {
      expect(getCurrentUser).toHaveBeenCalledTimes(1)
    })
    expect(setUserMock).not.toHaveBeenCalled()
    expect(result.current).toBeUndefined()
  })

  it('no debería llamar a setUser cuando ocurre un error de red inesperado', async () => {
    // Given: GET /users/me rechaza con un error de red sin respuesta del servidor
    ;(getCurrentUser as Mock).mockRejectedValue(new Error('Network Error'))

    // When: se monta el hook
    renderHook(() => useCurrentUserProfile())

    // Then: no se puebla user y no se propaga la excepción
    await waitFor(() => {
      expect(getCurrentUser).toHaveBeenCalledTimes(1)
    })
    expect(setUserMock).not.toHaveBeenCalled()
  })

  it('no debería poblar user si el componente se desmonta antes de que la petición resuelva', async () => {
    // Given: GET /users/me se resuelve manualmente, después del desmontaje
    let resolveGetCurrentUser: (value: CurrentUser) => void = () => {}
    ;(getCurrentUser as Mock).mockReturnValue(
      new Promise<CurrentUser>((resolve) => {
        resolveGetCurrentUser = resolve
      }),
    )

    // When: se monta y luego se desmonta el hook antes de que resuelva la promesa
    const { unmount } = renderHook(() => useCurrentUserProfile())
    unmount()
    resolveGetCurrentUser(mockUser)

    // Then: setUser nunca se invoca porque el effect ya fue cancelado
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(setUserMock).not.toHaveBeenCalled()
  })
})
