import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import type { ReactNode } from 'react'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useBookingsList } from './useBookingsList'
import { useBookings, BookingsProvider } from '../providers/BookingsProvider'
import { getBookings } from '../../../api/endpoints/bookingsApi'
import type { Booking, GetBookingsResponse } from '../../../api/endpoints/bookingsApi'

/**
 * getBookings (GET /bookings) se mockea por completo: el hook nunca debe
 * golpear el backend real durante el test (CLAUDE.md / SpecBookings.md §1, §3).
 */
vi.mock('../../../api/endpoints/bookingsApi', () => ({
  getBookings: vi.fn(),
}))

const mockBooking: Booking = {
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

function wrapper({ children }: { children: ReactNode }) {
  return <BookingsProvider>{children}</BookingsProvider>
}

/** Harness que combina el hook bajo prueba con el slice para inspeccionar sus mutaciones. */
function useHarness() {
  const list = useBookingsList()
  const bookings = useBookings()
  return { list, bookings }
}

describe('useBookingsList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.history.pushState({}, '', '/bookings')
  })

  it('debería exponer isLoading true como estado inicial, antes de que resuelva GET /bookings', () => {
    // Given: getBookings queda pendiente (nunca resuelve durante este test)
    ;(getBookings as Mock).mockReturnValue(new Promise(() => {}))

    // When: se monta el hook
    const { result } = renderHook(() => useHarness(), { wrapper })

    // Then: el estado inicial refleja la carga en curso
    expect(result.current.list.isLoading).toBe(true)
    expect(result.current.list.error).toBeNull()
  })

  it('debería llamar a getBookings al montar con los filters/page/limit vigentes del slice y poblar items/pagination (SpecBookings.md §1, §3)', async () => {
    // Given: GET /bookings resuelve con datos y paginación
    const response: GetBookingsResponse = {
      data: [mockBooking],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    }
    ;(getBookings as Mock).mockResolvedValue(response)

    // When: se monta el hook (sin filtros en la URL -> valores por defecto)
    const { result } = renderHook(() => useHarness(), { wrapper })

    // Then: se invoca getBookings con los filtros por defecto y se puebla el slice
    await waitFor(() => {
      expect(result.current.list.isLoading).toBe(false)
    })
    expect(getBookings).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      eventName: undefined,
      status: undefined,
      dateFrom: undefined,
      dateTo: undefined,
    })
    expect(result.current.bookings.items).toEqual([mockBooking])
    expect(result.current.bookings.total).toBe(1)
    expect(result.current.bookings.totalPages).toBe(1)
    expect(result.current.list.error).toBeNull()
  })

  it('debería mostrar el estado vacío cuando GET /bookings resuelve con data = [] (SpecBookings.md §4.1)', async () => {
    // Given: GET /bookings resuelve sin ningún booking
    const response: GetBookingsResponse = {
      data: [],
      pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
    }
    ;(getBookings as Mock).mockResolvedValue(response)

    // When: se monta el hook
    const { result } = renderHook(() => useHarness(), { wrapper })

    // Then: items queda vacío y no hay error
    await waitFor(() => {
      expect(result.current.list.isLoading).toBe(false)
    })
    expect(result.current.bookings.items).toEqual([])
    expect(result.current.list.error).toBeNull()
  })

  it('debería exponer un mensaje de error e isLoading false cuando GET /bookings falla', async () => {
    // Given: GET /bookings rechaza con un error inesperado
    ;(getBookings as Mock).mockRejectedValue(new Error('Network Error'))

    // When: se monta el hook
    const { result } = renderHook(() => useHarness(), { wrapper })

    // Then: se expone el mensaje de error fijo, sin loading
    await waitFor(() => {
      expect(result.current.list.isLoading).toBe(false)
    })
    expect(result.current.list.error).toBe(
      'No se pudieron cargar tus reservaciones. Intenta nuevamente.',
    )
  })

  it('debería volver a llamar a GET /bookings cuando cambian los filters vigentes del slice (fetch reactivo, SpecBookings.md §1)', async () => {
    // Given: la primera llamada resuelve exitosamente
    const firstResponse: GetBookingsResponse = {
      data: [mockBooking],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    }
    ;(getBookings as Mock).mockResolvedValue(firstResponse)
    const { result } = renderHook(() => useHarness(), { wrapper })
    await waitFor(() => {
      expect(result.current.list.isLoading).toBe(false)
    })
    expect(getBookings).toHaveBeenCalledTimes(1)

    // When: cambia filters.eventName en el slice
    act(() => {
      result.current.bookings.setFilters({
        eventName: 'Coldplay',
        status: '',
        dateFrom: '',
        dateTo: '',
      })
    })

    // Then: se vuelve a invocar getBookings con el nuevo filtro
    await waitFor(() => {
      expect(getBookings).toHaveBeenCalledTimes(2)
    })
    expect(getBookings).toHaveBeenLastCalledWith(
      expect.objectContaining({ eventName: 'Coldplay' }),
    )
  })

  it('debería volver a llamar a GET /bookings cuando cambia page o limit (SpecBookings.md §3)', async () => {
    // Given: la primera llamada resuelve exitosamente
    const response: GetBookingsResponse = {
      data: [mockBooking],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    }
    ;(getBookings as Mock).mockResolvedValue(response)
    const { result } = renderHook(() => useHarness(), { wrapper })
    await waitFor(() => {
      expect(result.current.list.isLoading).toBe(false)
    })

    // When: cambia page en el slice
    act(() => {
      result.current.bookings.setPage(2)
    })

    // Then: se vuelve a invocar getBookings con la nueva página
    await waitFor(() => {
      expect(getBookings).toHaveBeenCalledTimes(2)
    })
    expect(getBookings).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }))

    // When: cambia limit en el slice
    act(() => {
      result.current.bookings.setLimit(20)
    })

    // Then: se vuelve a invocar getBookings con el nuevo limit
    await waitFor(() => {
      expect(getBookings).toHaveBeenCalledTimes(3)
    })
    expect(getBookings).toHaveBeenLastCalledWith(expect.objectContaining({ limit: 20 }))
  })

  it('debería volver a ejecutar GET /bookings con los filters/page/limit vigentes al invocar refetch (revalidación, SpecBookings.md §5)', async () => {
    // Given: el hook ya montado con una respuesta inicial resuelta
    const response: GetBookingsResponse = {
      data: [mockBooking],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    }
    ;(getBookings as Mock).mockResolvedValue(response)
    const { result } = renderHook(() => useHarness(), { wrapper })
    await waitFor(() => {
      expect(result.current.list.isLoading).toBe(false)
    })
    expect(getBookings).toHaveBeenCalledTimes(1)

    // When: se invoca refetch manualmente (ej. tras 409/404 al cancelar)
    const updatedResponse: GetBookingsResponse = {
      data: [],
      pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
    }
    ;(getBookings as Mock).mockResolvedValueOnce(updatedResponse)
    await act(async () => {
      await result.current.list.refetch()
    })

    // Then: items se reemplaza por completo con la respuesta revalidada
    expect(getBookings).toHaveBeenCalledTimes(2)
    expect(result.current.bookings.items).toEqual([])
  })

  it('no debería actualizar el estado si el componente se desmonta antes de que GET /bookings resuelva', async () => {
    // Given: getBookings se resuelve manualmente, después del desmontaje
    let resolveGetBookings: (value: GetBookingsResponse) => void = () => {}
    ;(getBookings as Mock).mockReturnValue(
      new Promise<GetBookingsResponse>((resolve) => {
        resolveGetBookings = resolve
      }),
    )

    // When: se monta y luego se desmonta el hook antes de que resuelva la promesa
    const { result, unmount } = renderHook(() => useHarness(), { wrapper })
    unmount()
    resolveGetBookings({
      data: [mockBooking],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    })

    // Then: el estado nunca se actualiza porque el effect ya fue cancelado
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(result.current.list.isLoading).toBe(true)
  })
})
