import { describe, it, expect } from 'vitest'
import {
  parseBookingsFilters,
  parseBookingsPage,
  parseBookingsLimit,
} from './bookingsQueryParams'

function searchParamsFrom(query: string): URLSearchParams {
  return new URLSearchParams(query)
}

describe('bookingsQueryParams', () => {
  describe('parseBookingsFilters', () => {
    it('debería devolver los valores por defecto cuando no hay ningún query param presente (SpecBookings.md §1)', () => {
      // Given: un URLSearchParams vacío
      const searchParams = searchParamsFrom('')

      // When: se parsean los filtros
      const filters = parseBookingsFilters(searchParams)

      // Then: se devuelven los valores por defecto de BookingsFilters
      expect(filters).toEqual({
        eventName: '',
        status: '',
        dateFrom: '',
        dateTo: '',
      })
    })

    it('debería parsear eventName tal cual viene en la URL', () => {
      // Given: un query param eventName con un valor de texto libre
      const searchParams = searchParamsFrom('eventName=Coldplay')

      // When: se parsean los filtros
      const filters = parseBookingsFilters(searchParams)

      // Then: eventName se conserva sin transformar
      expect(filters.eventName).toBe('Coldplay')
    })

    it.each(['confirmed', 'pending', 'cancelled'] as const)(
      'debería parsear status=%s como un valor válido del enum (SpecBookings.md §1)',
      (status) => {
        // Given: un query param status con un valor válido del enum
        const searchParams = searchParamsFrom(`status=${status}`)

        // When: se parsean los filtros
        const filters = parseBookingsFilters(searchParams)

        // Then: status se conserva tal cual
        expect(filters.status).toBe(status)
      },
    )

    it('debería descartar status a cadena vacía cuando el valor no pertenece al enum (query param corrupto)', () => {
      // Given: un query param status con un valor fuera del enum confirmed|pending|cancelled
      const searchParams = searchParamsFrom('status=invalid-status')

      // When: se parsean los filtros
      const filters = parseBookingsFilters(searchParams)

      // Then: status cae a cadena vacía, sin invalidar el resto del parseo
      expect(filters.status).toBe('')
    })

    it('debería parsear dateFrom y dateTo cuando cumplen el formato YYYY-MM-DD', () => {
      // Given: dateFrom y dateTo con formato válido
      const searchParams = searchParamsFrom('dateFrom=2026-01-01&dateTo=2026-01-31')

      // When: se parsean los filtros
      const filters = parseBookingsFilters(searchParams)

      // Then: ambas fechas se conservan tal cual
      expect(filters.dateFrom).toBe('2026-01-01')
      expect(filters.dateTo).toBe('2026-01-31')
    })

    it('debería descartar dateFrom/dateTo a cadena vacía cuando el formato no es YYYY-MM-DD', () => {
      // Given: dateFrom y dateTo con formato inválido
      const searchParams = searchParamsFrom('dateFrom=01/01/2026&dateTo=31-01-2026x')

      // When: se parsean los filtros
      const filters = parseBookingsFilters(searchParams)

      // Then: ambas caen a cadena vacía
      expect(filters.dateFrom).toBe('')
      expect(filters.dateTo).toBe('')
    })

    it('debería descartar solo el campo corrupto sin afectar el resto de filtros válidos (SpecBookings.md §1)', () => {
      // Given: status inválido, pero eventName y fechas válidas
      const searchParams = searchParamsFrom(
        'eventName=Coldplay&status=not-a-status&dateFrom=2026-01-01&dateTo=2026-01-31',
      )

      // When: se parsean los filtros
      const filters = parseBookingsFilters(searchParams)

      // Then: únicamente status se descarta; el resto permanece intacto
      expect(filters).toEqual({
        eventName: 'Coldplay',
        status: '',
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31',
      })
    })
  })

  describe('parseBookingsPage', () => {
    it('debería devolver 1 por defecto cuando el param page no está presente (Postman collection)', () => {
      // Given: sin query param page
      const searchParams = searchParamsFrom('')

      // When/Then: cae al valor por defecto
      expect(parseBookingsPage(searchParams)).toBe(1)
    })

    it('debería parsear un valor entero válido de page', () => {
      // Given: page=3
      const searchParams = searchParamsFrom('page=3')

      // When/Then: se conserva el valor
      expect(parseBookingsPage(searchParams)).toBe(3)
    })

    it('debería caer a 1 cuando page es un valor no numérico', () => {
      // Given: page con un valor no numérico
      const searchParams = searchParamsFrom('page=abc')

      // When/Then: cae al valor por defecto vía .catch(1)
      expect(parseBookingsPage(searchParams)).toBe(1)
    })

    it('debería caer a 1 cuando page es menor a 1 (ej. 0 o negativo)', () => {
      // Given: page=0
      const searchParams = searchParamsFrom('page=0')

      // When/Then: falla min(1) y cae al valor por defecto
      expect(parseBookingsPage(searchParams)).toBe(1)
    })
  })

  describe('parseBookingsLimit', () => {
    it('debería devolver 10 por defecto cuando el param limit no está presente (Postman collection)', () => {
      // Given: sin query param limit
      const searchParams = searchParamsFrom('')

      // When/Then: cae al valor por defecto
      expect(parseBookingsLimit(searchParams)).toBe(10)
    })

    it('debería parsear un valor entero válido de limit dentro del rango permitido', () => {
      // Given: limit=25
      const searchParams = searchParamsFrom('limit=25')

      // When/Then: se conserva el valor
      expect(parseBookingsLimit(searchParams)).toBe(25)
    })

    it('debería caer a 10 cuando limit supera el máximo permitido (50)', () => {
      // Given: limit=100, por encima del máximo del Postman collection
      const searchParams = searchParamsFrom('limit=100')

      // When/Then: falla max(50) y cae al valor por defecto
      expect(parseBookingsLimit(searchParams)).toBe(10)
    })

    it('debería caer a 10 cuando limit es un valor no numérico', () => {
      // Given: limit con un valor no numérico
      const searchParams = searchParamsFrom('limit=abc')

      // When/Then: cae al valor por defecto vía .catch(10)
      expect(parseBookingsLimit(searchParams)).toBe(10)
    })
  })
})
