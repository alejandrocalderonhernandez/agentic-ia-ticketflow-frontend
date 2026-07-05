import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { httpClient } from '../httpClient'
import { getCurrentUser } from './usersApi'
import type { CurrentUser } from './usersApi'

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

describe('usersApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('getCurrentUser', () => {
    it('debería llamar a GET /users/me y retornar response.data', async () => {
      // Given: httpClient.get resuelve con el perfil del usuario autenticado (SpecHttp.md §5.4)
      const responseData: CurrentUser = {
        id: 'usr-001',
        name: 'Sofía',
        lastname: 'Hernández',
        email: 'sofia.hernandez@ticketflow.com',
        phone: '+525511223344',
      }
      ;(httpClient.get as Mock).mockResolvedValue({ data: responseData })

      // When: se invoca getCurrentUser
      const result = await getCurrentUser()

      // Then: se llamó a httpClient.get con la url exacta y se retornó response.data
      expect(httpClient.get).toHaveBeenCalledWith('/users/me')
      expect(result).toEqual(responseData)
    })

    it('debería propagar el error 401 UNAUTHORIZED cuando el token es inválido o falta', async () => {
      // Given: el backend responde 401 porque el request protegido no tiene token válido
      const error = errorWithResponse(401, {
        error: 'UNAUTHORIZED',
        message: 'Invalid or missing token',
      })
      ;(httpClient.get as Mock).mockRejectedValue(error)

      // When/Then: getCurrentUser propaga el error tal cual, sin manejarlo localmente
      await expect(getCurrentUser()).rejects.toBe(error)
    })
  })
})
