import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { httpClient } from '../httpClient'
import { login, logout } from './authApi'
import type { LoginRequest, LoginResponse, LogoutResponse } from './authApi'

/**
 * Se mockea httpClient (Axios) por completo: nunca se golpea el backend real.
 * Cada endpoint module solo debe delegar en httpClient.<método> y retornar
 * response.data — eso es lo que se testea aquí.
 */
vi.mock('../httpClient', () => ({
  httpClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}))

function errorWithResponse(status: number, data: unknown) {
  return {
    isAxiosError: true,
    message: `Request failed with status code ${status}`,
    response: { status, statusText: 'Error', data, headers: {}, config: {} },
  }
}

describe('authApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('login', () => {
    const payload: LoginRequest = {
      email: 'sofia.hernandez@ticketflow.com',
      password: 'ticket123',
    }

    it('debería llamar a POST /auth/login con el body recibido y retornar response.data', async () => {
      // Given: httpClient.post resuelve con un LoginResponse válido (SpecHttp.md §5.2)
      const responseData: LoginResponse = {
        token: 'tok_550e8400-e29b-41d4-a716-446655440000',
        user: {
          id: 'usr-001',
          name: 'Sofía',
          lastname: 'Hernández',
          email: 'sofia.hernandez@ticketflow.com',
          phone: '+525511223344',
        },
      }
      ;(httpClient.post as Mock).mockResolvedValue({ data: responseData })

      // When: se invoca login con las credenciales
      const result = await login(payload)

      // Then: se llamó a httpClient.post con la url y el body exactos, y se retornó response.data
      expect(httpClient.post).toHaveBeenCalledWith('/auth/login', payload)
      expect(result).toEqual(responseData)
    })

    it('debería propagar el error 400 VALIDATION_ERROR cuando el body es inválido', async () => {
      // Given: el backend responde 400 por campos faltantes
      const error = errorWithResponse(400, {
        error: 'VALIDATION_ERROR',
        message: 'email and password are required',
      })
      ;(httpClient.post as Mock).mockRejectedValue(error)

      // When/Then: login propaga el error tal cual, sin transformarlo
      await expect(login(payload)).rejects.toBe(error)
    })

    it('debería propagar el error 401 INVALID_CREDENTIALS cuando las credenciales son incorrectas', async () => {
      // Given: el backend responde 401 con el código de negocio INVALID_CREDENTIALS
      const error = errorWithResponse(401, {
        error: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      })
      ;(httpClient.post as Mock).mockRejectedValue(error)

      // When/Then: el endpoint module no intercepta este error de negocio, lo propaga
      await expect(login(payload)).rejects.toBe(error)
    })
  })

  describe('logout', () => {
    it('debería llamar a POST /auth/logout sin body y retornar response.data', async () => {
      // Given: httpClient.post resuelve con un LogoutResponse válido (SpecHttp.md §5.3)
      const responseData: LogoutResponse = { message: 'Logged out successfully' }
      ;(httpClient.post as Mock).mockResolvedValue({ data: responseData })

      // When: se invoca logout
      const result = await logout()

      // Then: se llamó a httpClient.post únicamente con la url, sin body, y se retornó response.data
      expect(httpClient.post).toHaveBeenCalledWith('/auth/logout')
      expect(result).toEqual(responseData)
    })

    it('debería propagar el error 401 UNAUTHORIZED cuando el token es inválido o falta', async () => {
      // Given: el backend responde 401 porque el token no es válido
      const error = errorWithResponse(401, {
        error: 'UNAUTHORIZED',
        message: 'Invalid or missing token',
      })
      ;(httpClient.post as Mock).mockRejectedValue(error)

      // When/Then: logout propaga el error sin manejarlo localmente
      await expect(logout()).rejects.toBe(error)
    })
  })
})
