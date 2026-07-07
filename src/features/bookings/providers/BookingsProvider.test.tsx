import { describe, it, expect, afterEach } from 'vitest'
import type { ReactNode } from 'react'
import { renderHook, act } from '@testing-library/react'
import { BookingsProvider, useBookings, DEFAULT_BOOKINGS_FILTERS } from './BookingsProvider'
import type { Booking } from '../../../api/endpoints/bookingsApi'

const mockBookingOne: Booking = {
  id: 'TF-001',
  status: 'confirmed',
  total: 158,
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

const mockBookingTwo: Booking = {
  ...mockBookingOne,
  id: 'TF-002',
  status: 'pending',
  eventName: 'Coldplay',
}

function wrapper({ children }: { children: ReactNode }) {
  return <BookingsProvider>{children}</BookingsProvider>
}

describe('BookingsProvider / useBookings', () => {
  const originalLocation = window.location.href

  afterEach(() => {
    window.history.pushState({}, '', originalLocation)
  })

  it('debería exponer los valores por defecto del slice bookings cuando la URL no trae query params (SpecState.md §5)', () => {
    // Given: window.location.search vacío
    window.history.pushState({}, '', '/bookings')

    // When: se monta el hook envuelto en BookingsProvider
    const { result } = renderHook(() => useBookings(), { wrapper })

    // Then: el estado inicial refleja los valores por defecto
    expect(result.current.filters).toEqual(DEFAULT_BOOKINGS_FILTERS)
    expect(result.current.page).toBe(1)
    expect(result.current.limit).toBe(10)
    expect(result.current.items).toEqual([])
    expect(result.current.total).toBe(0)
    expect(result.current.totalPages).toBe(0)
  })

  it('debería inicializar filters/page/limit a partir de window.location.search (enlace compartido, SpecBookings.md §1)', () => {
    // Given: la URL ya trae filtros, page y limit al momento de montar el provider
    window.history.pushState(
      {},
      '',
      '/bookings?eventName=Coldplay&status=confirmed&dateFrom=2026-01-01&dateTo=2026-01-31&page=2&limit=20',
    )

    // When: se monta el hook envuelto en BookingsProvider
    const { result } = renderHook(() => useBookings(), { wrapper })

    // Then: el slice refleja, desde el primer render, los valores de la URL
    expect(result.current.filters).toEqual({
      eventName: 'Coldplay',
      status: 'confirmed',
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
    })
    expect(result.current.page).toBe(2)
    expect(result.current.limit).toBe(20)
  })

  it('debería actualizar filters al invocar setFilters', () => {
    // Given: el hook montado con su estado inicial
    window.history.pushState({}, '', '/bookings')
    const { result } = renderHook(() => useBookings(), { wrapper })

    // When: se invoca setFilters con un nuevo conjunto de filtros
    const newFilters = {
      eventName: 'Bad Liebre',
      status: 'pending' as const,
      dateFrom: '2026-02-01',
      dateTo: '2026-02-28',
    }
    act(() => {
      result.current.setFilters(newFilters)
    })

    // Then: el slice queda poblado con los nuevos filtros
    expect(result.current.filters).toEqual(newFilters)
  })

  it('debería actualizar page al invocar setPage', () => {
    // Given: el hook montado con su estado inicial
    window.history.pushState({}, '', '/bookings')
    const { result } = renderHook(() => useBookings(), { wrapper })

    // When: se invoca setPage
    act(() => {
      result.current.setPage(5)
    })

    // Then: page queda actualizado
    expect(result.current.page).toBe(5)
  })

  it('debería actualizar limit al invocar setLimit', () => {
    // Given: el hook montado con su estado inicial
    window.history.pushState({}, '', '/bookings')
    const { result } = renderHook(() => useBookings(), { wrapper })

    // When: se invoca setLimit
    act(() => {
      result.current.setLimit(50)
    })

    // Then: limit queda actualizado
    expect(result.current.limit).toBe(50)
  })

  it('debería reemplazar items por completo al invocar setItems (SpecState.md §5.2)', () => {
    // Given: el hook montado con su estado inicial
    window.history.pushState({}, '', '/bookings')
    const { result } = renderHook(() => useBookings(), { wrapper })

    // When: se invoca setItems con la respuesta de GET /bookings
    act(() => {
      result.current.setItems([mockBookingOne, mockBookingTwo])
    })

    // Then: items queda reemplazado por completo
    expect(result.current.items).toEqual([mockBookingOne, mockBookingTwo])
  })

  it('debería actualizar total y totalPages al invocar setPagination, sin tocar el resto del slice', () => {
    // Given: items ya poblados
    window.history.pushState({}, '', '/bookings')
    const { result } = renderHook(() => useBookings(), { wrapper })
    act(() => {
      result.current.setItems([mockBookingOne])
    })

    // When: se invoca setPagination con los totales de la respuesta paginada
    act(() => {
      result.current.setPagination({ total: 42, totalPages: 5 })
    })

    // Then: total y totalPages quedan actualizados, e items no se ve afectado
    expect(result.current.total).toBe(42)
    expect(result.current.totalPages).toBe(5)
    expect(result.current.items).toEqual([mockBookingOne])
  })

  it('debería mutar únicamente el ítem correspondiente al invocar updateItem (optimistic update, SpecBookings.md §5)', () => {
    // Given: dos ítems distintos ya cargados en items
    window.history.pushState({}, '', '/bookings')
    const { result } = renderHook(() => useBookings(), { wrapper })
    act(() => {
      result.current.setItems([mockBookingOne, mockBookingTwo])
    })

    // When: se invoca updateItem sobre el primer booking, tras una cancelación exitosa
    act(() => {
      result.current.updateItem('TF-001', {
        status: 'cancelled',
        cancelledAt: '2026-07-04T16:00:00.000Z',
      })
    })

    // Then: solo el ítem TF-001 queda mutado; TF-002 permanece intacto
    expect(result.current.items).toEqual([
      { ...mockBookingOne, status: 'cancelled', cancelledAt: '2026-07-04T16:00:00.000Z' },
      mockBookingTwo,
    ])
  })

  it('no debería mutar ningún ítem cuando updateItem recibe un id que no existe en items', () => {
    // Given: items ya cargados
    window.history.pushState({}, '', '/bookings')
    const { result } = renderHook(() => useBookings(), { wrapper })
    act(() => {
      result.current.setItems([mockBookingOne, mockBookingTwo])
    })

    // When: se invoca updateItem con un id inexistente
    act(() => {
      result.current.updateItem('TF-999', { status: 'cancelled' })
    })

    // Then: items permanece exactamente igual
    expect(result.current.items).toEqual([mockBookingOne, mockBookingTwo])
  })

  it('debería retornar el valor por defecto "no-op" cuando useBookings se usa fuera de BookingsProvider, sin lanzar error', () => {
    // Given/When: se monta el hook sin envolverlo en <BookingsProvider>
    const { result } = renderHook(() => useBookings())

    // Then: retorna el contexto por defecto, sin romper el árbol
    expect(result.current.filters).toEqual(DEFAULT_BOOKINGS_FILTERS)
    expect(result.current.page).toBe(1)
    expect(result.current.limit).toBe(10)
    expect(result.current.items).toEqual([])
    expect(result.current.total).toBe(0)
    expect(result.current.totalPages).toBe(0)
    expect(() => result.current.setFilters(DEFAULT_BOOKINGS_FILTERS)).not.toThrow()
    expect(() => result.current.setPage(1)).not.toThrow()
    expect(() => result.current.setLimit(10)).not.toThrow()
    expect(() => result.current.setItems([])).not.toThrow()
    expect(() => result.current.setPagination({ total: 0, totalPages: 0 })).not.toThrow()
    expect(() => result.current.updateItem('TF-001', {})).not.toThrow()
  })
})
