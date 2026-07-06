import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import type { ReactNode } from 'react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useLogout } from './useLogout'
import { logout } from '../../../api/endpoints/authApi'
import { clearToken } from '../../../api/tokenStorage'
import { useAuth } from '../../../app/providers/AuthProvider'

const navigateMock = vi.fn()
const resetUserMock = vi.fn()

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return {
    ...actual,
    useNavigate: () => navigateMock,
  }
})

vi.mock('../../../api/endpoints/authApi', () => ({
  logout: vi.fn(),
}))

vi.mock('../../../api/tokenStorage', () => ({
  clearToken: vi.fn(),
}))

/**
 * useAuth se mockea para poder espiar resetUser (SpecState.md §2 —
 * TF-4/REFACTOR: useLogout ahora también resetea el slice `auth` al
 * finalizar el flujo de logout, con éxito o con 401 ya manejado por el
 * interceptor global).
 */
vi.mock('../../../app/providers/AuthProvider', () => ({
  useAuth: vi.fn(),
}))

function wrapper({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}

function errorWithResponse(status: number, data: unknown) {
  return {
    isAxiosError: true,
    message: `Request failed with status code ${status}`,
    response: { status, statusText: 'Error', data, headers: {}, config: {} },
  }
}

describe('useLogout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(useAuth as Mock).mockReturnValue({
      user: null,
      isAuthenticated: false,
      setUser: vi.fn(),
      resetUser: resetUserMock,
    })
  })

  it('debería llamar a logout, limpiar el token, resetear el usuario del contexto auth y navegar a /login cuando el backend responde 200 (SpecAuth.md §3.1)', async () => {
    // Given: logout resuelve exitosamente
    ;(logout as Mock).mockResolvedValue({ message: 'Logged out successfully' })
    const { result } = renderHook(() => useLogout(), { wrapper })

    // When: se invoca handleLogout
    await act(async () => {
      await result.current.handleLogout()
    })

    // Then: se limpia el token, se resetea el slice auth y se navega a /login
    expect(logout).toHaveBeenCalledTimes(1)
    expect(clearToken).toHaveBeenCalledTimes(1)
    expect(resetUserMock).toHaveBeenCalledTimes(1)
    expect(navigateMock).toHaveBeenCalledWith('/login', { replace: true })
  })

  it('debería marcar isLoggingOut como true durante la petición y volver a false al finalizar', async () => {
    // Given: logout resuelve tras ser invocada (se controla la resolución manualmente)
    let resolveLogout: (value: { message: string }) => void = () => {}
    ;(logout as Mock).mockReturnValue(
      new Promise((resolve) => {
        resolveLogout = resolve
      }),
    )
    const { result } = renderHook(() => useLogout(), { wrapper })

    // When: se invoca handleLogout sin esperar a que resuelva todavía
    let logoutPromise!: Promise<void>
    act(() => {
      logoutPromise = result.current.handleLogout()
    })

    // Then: mientras la petición está en curso, isLoggingOut es true
    await waitFor(() => {
      expect(result.current.isLoggingOut).toBe(true)
    })

    // When: la petición resuelve
    await act(async () => {
      resolveLogout({ message: 'Logged out successfully' })
      await logoutPromise
    })

    // Then: isLoggingOut vuelve a false al finalizar (bloque finally)
    expect(result.current.isLoggingOut).toBe(false)
  })

  it('no debería re-lanzar el error ni dejarlo sin capturar cuando el backend responde 401, pero sí debería resetear el usuario del contexto auth en el finally (ya manejado por el interceptor global)', async () => {
    // Given: logout rechaza con un 401 UNAUTHORIZED (SpecAuth.md §3.1 paso 4)
    ;(logout as Mock).mockRejectedValue(
      errorWithResponse(401, {
        error: 'UNAUTHORIZED',
        message: 'Invalid or missing token',
      }),
    )
    const { result } = renderHook(() => useLogout(), { wrapper })

    // When/Then: handleLogout no lanza excepción hacia afuera
    await expect(
      act(async () => {
        await result.current.handleLogout()
      }),
    ).resolves.not.toThrow()

    // Then: el componente de logout no duplica clearToken/navigate — eso ya lo hizo el interceptor global —
    // pero sí resetea el slice auth en el finally, porque la sesión igualmente termina
    expect(clearToken).not.toHaveBeenCalled()
    expect(navigateMock).not.toHaveBeenCalled()
    expect(resetUserMock).toHaveBeenCalledTimes(1)
    expect(result.current.isLoggingOut).toBe(false)
  })

  it('no debería llamar a clearToken ni navegar cuando ocurre un error de red inesperado, pero sí debería resetear el usuario del contexto auth en el finally', async () => {
    // Given: logout rechaza con un error sin respuesta del servidor
    ;(logout as Mock).mockRejectedValue(new Error('Network Error'))
    const { result } = renderHook(() => useLogout(), { wrapper })

    // When: se invoca handleLogout
    await act(async () => {
      await result.current.handleLogout()
    })

    // Then: el error se captura silenciosamente, sin efectos de sesión de token/navegación,
    // pero el slice auth igual se resetea en el finally
    expect(clearToken).not.toHaveBeenCalled()
    expect(navigateMock).not.toHaveBeenCalled()
    expect(resetUserMock).toHaveBeenCalledTimes(1)
    expect(result.current.isLoggingOut).toBe(false)
  })
})
