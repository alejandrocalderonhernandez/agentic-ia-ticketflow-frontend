import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { httpClient } from '../httpClient'
import { getEvents, getEventSeats } from './eventsApi'
import type { GetEventsResponse, EventSeatsResponse } from './eventsApi'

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

describe('eventsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('getEvents', () => {
    it('debería llamar a GET /events sin query params y retornar response.data', async () => {
      // Given: httpClient.get resuelve con la lista completa de eventos (SpecHttp.md §5.5)
      const responseData: GetEventsResponse = {
        data: [
          {
            id: 'evt-001',
            venueId: 'ven-001',
            name: 'Bad Liebre',
            date: '2025-02-15',
            time: '21:00',
            location: 'Ciudad de México, México',
            imageUrl: 'https://example.com/bad-liebre.png',
            basePrice: 150,
            currency: 'USD',
          },
        ],
      }
      ;(httpClient.get as Mock).mockResolvedValue({ data: responseData })

      // When: se invoca getEvents
      const result = await getEvents()

      // Then: se llamó a httpClient.get con la url exacta, sin params, y se retornó response.data
      expect(httpClient.get).toHaveBeenCalledWith('/events')
      expect(result).toEqual(responseData)
    })

    it('debería propagar el error 401 UNAUTHORIZED cuando el token es inválido o falta', async () => {
      // Given: el backend responde 401
      const error = errorWithResponse(401, {
        error: 'UNAUTHORIZED',
        message: 'Invalid or missing token',
      })
      ;(httpClient.get as Mock).mockRejectedValue(error)

      // When/Then: getEvents propaga el error tal cual
      await expect(getEvents()).rejects.toBe(error)
    })
  })

  describe('getEventSeats', () => {
    it('debería llamar a GET /events/:id/seats interpolando el eventId recibido y retornar response.data', async () => {
      // Given: httpClient.get resuelve con el detalle de zonas y asientos (SpecHttp.md §5.6)
      const responseData: EventSeatsResponse = {
        eventId: 'evt-001',
        venueType: 'arena',
        zones: [{ id: 'zon-001', name: 'VIP', color: '#e94560', price: 150 }],
        seats: [
          { seatId: 'sea-001', row: 1, col: 1, zone: 'zon-001', status: 'occupied' },
        ],
      }
      ;(httpClient.get as Mock).mockResolvedValue({ data: responseData })

      // When: se invoca getEventSeats con un eventId concreto
      const result = await getEventSeats('evt-001')

      // Then: se llamó a httpClient.get con la url interpolada correctamente
      expect(httpClient.get).toHaveBeenCalledWith('/events/evt-001/seats')
      expect(result).toEqual(responseData)
    })

    it('debería propagar el error 401 UNAUTHORIZED cuando el token es inválido o falta', async () => {
      // Given: el backend responde 401
      const error = errorWithResponse(401, {
        error: 'UNAUTHORIZED',
        message: 'Invalid or missing token',
      })
      ;(httpClient.get as Mock).mockRejectedValue(error)

      // When/Then: getEventSeats propaga el error tal cual
      await expect(getEventSeats('evt-001')).rejects.toBe(error)
    })

    it('debería propagar el error 404 EVENT_NOT_FOUND cuando el evento no existe', async () => {
      // Given: el backend responde 404 porque el eventId no corresponde a ningún evento
      const error = errorWithResponse(404, {
        error: 'EVENT_NOT_FOUND',
        message: 'Event not found',
      })
      ;(httpClient.get as Mock).mockRejectedValue(error)

      // When/Then: getEventSeats propaga el error de negocio para que el componente lo maneje
      await expect(getEventSeats('evt-inexistente')).rejects.toBe(error)
    })
  })
})
