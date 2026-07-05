import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { httpClient } from '../httpClient'
import { createBooking, getBookings, cancelBooking } from './bookingsApi'
import type {
  Booking,
  CreateBookingRequest,
  GetBookingsResponse,
  CancelBookingResponse,
} from './bookingsApi'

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

describe('bookingsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('createBooking', () => {
    const payload: CreateBookingRequest = {
      eventId: 'evt-001',
      seatId: 'sea-002',
      contactEmail: 'sofia.hernandez@ticketflow.com',
      contactPhone: '+525511223344',
      payment: { method: 'card', transactionId: 'txn-583921' },
      total: 150,
    }

    it('debería llamar a POST /bookings con el body recibido y retornar response.data', async () => {
      // Given: httpClient.post resuelve con un booking confirmado (SpecHttp.md §5.8)
      const responseData: Booking = {
        id: 'TF-583921',
        status: 'confirmed',
        total: 150,
        currency: 'USD',
        contactEmail: 'sofia.hernandez@ticketflow.com',
        paymentMethod: 'card',
        transactionId: 'txn-583921',
        createdAt: '2026-07-04 15:31:00',
        cancelledAt: null,
        eventId: 'evt-001',
        eventName: 'Bad Liebre',
        eventDate: '2025-02-15',
        eventTime: '21:00',
        location: 'Ciudad de México, México',
        seatId: 'sea-002',
        row: 1,
        col: 2,
        zone: 'VIP',
      }
      ;(httpClient.post as Mock).mockResolvedValue({ data: responseData })

      // When: se invoca createBooking con el payload completo
      const result = await createBooking(payload)

      // Then: se llamó a httpClient.post con la url y el body exactos, y se retornó response.data
      expect(httpClient.post).toHaveBeenCalledWith('/bookings', payload)
      expect(result).toEqual(responseData)
    })

    it('debería propagar el error 400 VALIDATION_ERROR cuando faltan campos requeridos', async () => {
      // Given: el backend responde 400 por campos faltantes
      const error = errorWithResponse(400, {
        error: 'VALIDATION_ERROR',
        message: 'eventId, seatId, contactEmail, contactPhone and payment are required',
      })
      ;(httpClient.post as Mock).mockRejectedValue(error)

      // When/Then: createBooking propaga el error tal cual
      await expect(createBooking(payload)).rejects.toBe(error)
    })

    it('debería propagar el error 401 UNAUTHORIZED cuando el token es inválido o falta', async () => {
      // Given: el backend responde 401
      const error = errorWithResponse(401, {
        error: 'UNAUTHORIZED',
        message: 'Invalid or missing token',
      })
      ;(httpClient.post as Mock).mockRejectedValue(error)

      // When/Then: createBooking propaga el error tal cual
      await expect(createBooking(payload)).rejects.toBe(error)
    })

    it('debería propagar el error 409 SEAT_UNAVAILABLE cuando el asiento ya no está disponible', async () => {
      // Given: el backend responde 409 porque otro usuario reservó el asiento primero
      const error = errorWithResponse(409, {
        error: 'SEAT_UNAVAILABLE',
        message: 'The selected seat is not available',
      })
      ;(httpClient.post as Mock).mockRejectedValue(error)

      // When/Then: createBooking propaga el error de negocio para manejo local
      await expect(createBooking(payload)).rejects.toBe(error)
    })
  })

  describe('getBookings', () => {
    it('debería llamar a GET /bookings sin params cuando no se recibe ningún filtro', async () => {
      // Given: httpClient.get resuelve con una lista paginada vacía
      const responseData: GetBookingsResponse = {
        data: [],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
      }
      ;(httpClient.get as Mock).mockResolvedValue({ data: responseData })

      // When: se invoca getBookings sin argumentos
      const result = await getBookings()

      // Then: se llamó a httpClient.get con params undefined y se retornó response.data
      expect(httpClient.get).toHaveBeenCalledWith('/bookings', { params: undefined })
      expect(result).toEqual(responseData)
    })

    it('debería llamar a GET /bookings reenviando los query params recibidos tal cual', async () => {
      // Given: filtros de búsqueda concretos y una respuesta paginada con datos
      const params = {
        page: 2,
        limit: 20,
        status: 'confirmed' as const,
        eventName: 'Bad Liebre',
        dateFrom: '2025-01-01',
        dateTo: '2025-12-31',
      }
      const responseData: GetBookingsResponse = {
        data: [],
        pagination: { page: 2, limit: 20, total: 0, totalPages: 0 },
      }
      ;(httpClient.get as Mock).mockResolvedValue({ data: responseData })

      // When: se invoca getBookings con los filtros
      const result = await getBookings(params)

      // Then: los params se reenvían sin transformación dentro de { params }
      expect(httpClient.get).toHaveBeenCalledWith('/bookings', { params })
      expect(result).toEqual(responseData)
    })

    it('debería propagar el error 401 UNAUTHORIZED cuando el token es inválido o falta', async () => {
      // Given: el backend responde 401
      const error = errorWithResponse(401, {
        error: 'UNAUTHORIZED',
        message: 'Invalid or missing token',
      })
      ;(httpClient.get as Mock).mockRejectedValue(error)

      // When/Then: getBookings propaga el error tal cual
      await expect(getBookings()).rejects.toBe(error)
    })
  })

  describe('cancelBooking', () => {
    it('debería llamar a PATCH /bookings/:id/cancel interpolando el id recibido y retornar response.data', async () => {
      // Given: httpClient.patch resuelve con el booking cancelado (SpecHttp.md §5.10)
      const responseData: CancelBookingResponse = {
        id: 'TF-001',
        status: 'cancelled',
        cancelledAt: '2026-07-04T16:00:00.000Z',
      }
      ;(httpClient.patch as Mock).mockResolvedValue({ data: responseData })

      // When: se invoca cancelBooking con un id concreto
      const result = await cancelBooking('TF-001')

      // Then: se llamó a httpClient.patch con la url interpolada, sin body, y se retornó response.data
      expect(httpClient.patch).toHaveBeenCalledWith('/bookings/TF-001/cancel')
      expect(result).toEqual(responseData)
    })

    it('debería propagar el error 401 UNAUTHORIZED cuando el token es inválido o falta', async () => {
      // Given: el backend responde 401
      const error = errorWithResponse(401, {
        error: 'UNAUTHORIZED',
        message: 'Invalid or missing token',
      })
      ;(httpClient.patch as Mock).mockRejectedValue(error)

      // When/Then: cancelBooking propaga el error tal cual
      await expect(cancelBooking('TF-001')).rejects.toBe(error)
    })

    it('debería propagar el error 404 BOOKING_NOT_FOUND cuando el booking no existe o no pertenece al usuario', async () => {
      // Given: el backend responde 404 porque el id no corresponde a ningún booking del usuario
      const error = errorWithResponse(404, {
        error: 'BOOKING_NOT_FOUND',
        message: 'Booking not found',
      })
      ;(httpClient.patch as Mock).mockRejectedValue(error)

      // When/Then: cancelBooking propaga el error de negocio
      await expect(cancelBooking('TF-inexistente')).rejects.toBe(error)
    })

    it('debería propagar el error 409 INVALID_TRANSITION cuando el booking ya fue cancelado (no es idempotente)', async () => {
      // Given: el backend responde 409 porque el booking ya estaba cancelado (SpecHttp.md §5.10)
      const error = errorWithResponse(409, {
        error: 'INVALID_TRANSITION',
        message: 'This booking cannot be cancelled in its current state',
      })
      ;(httpClient.patch as Mock).mockRejectedValue(error)

      // When/Then: cancelBooking propaga el error de negocio sin manejarlo localmente
      await expect(cancelBooking('TF-001')).rejects.toBe(error)
    })
  })
})
