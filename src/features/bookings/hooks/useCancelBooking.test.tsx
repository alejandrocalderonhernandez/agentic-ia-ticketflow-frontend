import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import type { ReactNode } from 'react'
import { renderHook, act, waitFor } from '@testing-library/react'
import {
  useCancelBooking,
  INVALID_TRANSITION_MESSAGE,
  BOOKING_NOT_FOUND_MESSAGE,
} from './useCancelBooking'
import { useBookings, BookingsProvider } from '../providers/BookingsProvider'
import { cancelBooking } from '../../../api/endpoints/bookingsApi'
import type { Booking, CancelBookingResponse } from '../../../api/endpoints/bookingsApi'
import { showToast } from '../../../shared/components/Toast'

/**
 * cancelBooking (PATCH /bookings/:id/cancel) se mockea por completo: el
 * hook nunca debe golpear el backend real durante el test (CLAUDE.md /
 * SpecBookings.md §5).
 */
vi.mock('../../../api/endpoints/bookingsApi', () => ({
  cancelBooking: vi.fn(),
}))

/**
 * showToast (FIX-2, sobre react-hot-toast) se mockea por completo: el hook
 * nunca debe disparar un toast real durante el test.
 */
vi.mock('../../../shared/components/Toast', () => ({
  showToast: { success: vi.fn(), error: vi.fn() },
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

/** Mismo helper de `usePaymentForm.test.tsx` para simular un AxiosError con response. */
function errorWithResponse(status: number, data: unknown) {
  return {
    isAxiosError: true,
    message: `Request failed with status code ${status}`,
    response: { status, statusText: 'Error', data, headers: {}, config: {} },
  }
}

/** Harness: expone el slice real (para verificar el optimistic update) + el hook bajo prueba. */
function useHarness(refetch: () => Promise<void>) {
  const bookings = useBookings()
  const cancelHook = useCancelBooking({ refetch })
  return { bookings, cancelHook }
}

describe('useCancelBooking', () => {
  let refetchMock: Mock

  beforeEach(() => {
    vi.clearAllMocks()
    window.history.pushState({}, '', '/bookings')
    refetchMock = vi.fn().mockResolvedValue(undefined)
  })

  it('debería exponer cancellingId null y errorMessage null como estado inicial', () => {
    // Given/When: se monta el hook sin ninguna acción previa
    const { result } = renderHook(() => useHarness(refetchMock), { wrapper })

    // Then: no hay cancelación en curso ni error
    expect(result.current.cancelHook.cancellingId).toBeNull()
    expect(result.current.cancelHook.errorMessage).toBeNull()
  })

  describe('éxito (200)', () => {
    it('debería actualizar únicamente el ítem cancelado con su nuevo status y cancelledAt (optimistic update, SpecBookings.md §5)', async () => {
      // Given: el ítem confirmed ya cargado en items, y PATCH /bookings/:id/cancel resuelve con éxito
      const cancelResponse: CancelBookingResponse = {
        id: 'TF-001',
        status: 'cancelled',
        cancelledAt: '2026-07-04T16:00:00.000Z',
      }
      ;(cancelBooking as Mock).mockResolvedValue(cancelResponse)
      const { result } = renderHook(() => useHarness(refetchMock), { wrapper })
      act(() => {
        result.current.bookings.setItems([mockBooking])
      })

      // When: se confirma la cancelación del booking
      await act(async () => {
        await result.current.cancelHook.confirmCancel(mockBooking)
      })

      // Then: se llama a cancelBooking con el id correcto y se muta solo ese ítem
      expect(cancelBooking).toHaveBeenCalledWith('TF-001')
      expect(result.current.bookings.items).toEqual([
        { ...mockBooking, status: 'cancelled', cancelledAt: '2026-07-04T16:00:00.000Z' },
      ])
      expect(result.current.cancelHook.errorMessage).toBeNull()
      expect(result.current.cancelHook.cancellingId).toBeNull()
      expect(refetchMock).not.toHaveBeenCalled()

      // Then: se notifica el éxito vía showToast.success (FIX-2)
      expect(showToast.success).toHaveBeenCalledWith(
        'Reservación cancelada correctamente.',
      )
      expect(showToast.error).not.toHaveBeenCalled()
    })

    it('debería exponer cancellingId con el id del booking mientras la petición está en curso, y limpiarlo al finalizar', async () => {
      // Given: cancelBooking queda pendiente hasta resolverse manualmente
      let resolveCancelBooking: (value: CancelBookingResponse) => void = () => {}
      ;(cancelBooking as Mock).mockReturnValue(
        new Promise<CancelBookingResponse>((resolve) => {
          resolveCancelBooking = resolve
        }),
      )
      const { result } = renderHook(() => useHarness(refetchMock), { wrapper })
      act(() => {
        result.current.bookings.setItems([mockBooking])
      })

      // When: se invoca confirmCancel (sin esperar a que resuelva)
      let confirmPromise!: Promise<void>
      act(() => {
        confirmPromise = result.current.cancelHook.confirmCancel(mockBooking)
      })

      // Then: cancellingId refleja el id del booking en curso
      expect(result.current.cancelHook.cancellingId).toBe('TF-001')

      // When: la petición resuelve
      await act(async () => {
        resolveCancelBooking({
          id: 'TF-001',
          status: 'cancelled',
          cancelledAt: '2026-07-04T16:00:00.000Z',
        })
        await confirmPromise
      })

      // Then: cancellingId vuelve a null
      expect(result.current.cancelHook.cancellingId).toBeNull()
    })
  })

  describe('error 409 — INVALID_TRANSITION', () => {
    it('debería mostrar el mensaje de INVALID_TRANSITION y revalidar vía refetch, sin mutar items localmente (SpecBookings.md §5.2)', async () => {
      // Given: PATCH /bookings/:id/cancel rechaza con 409 INVALID_TRANSITION
      ;(cancelBooking as Mock).mockRejectedValue(
        errorWithResponse(409, {
          error: 'INVALID_TRANSITION',
          message: 'This booking cannot be cancelled in its current state',
        }),
      )
      const { result } = renderHook(() => useHarness(refetchMock), { wrapper })
      act(() => {
        result.current.bookings.setItems([mockBooking])
      })

      // When: se confirma la cancelación
      await act(async () => {
        await result.current.cancelHook.confirmCancel(mockBooking)
      })

      // Then: se muestra el mensaje fijo de INVALID_TRANSITION y se revalida con refetch
      expect(result.current.cancelHook.errorMessage).toBe(INVALID_TRANSITION_MESSAGE)
      expect(refetchMock).toHaveBeenCalledTimes(1)
      // Then: no se aplicó ninguna mutación optimista local sobre el ítem
      expect(result.current.bookings.items).toEqual([mockBooking])
      expect(result.current.cancelHook.cancellingId).toBeNull()

      // Then: se notifica el mismo mensaje vía showToast.error (FIX-2)
      expect(showToast.error).toHaveBeenCalledWith(INVALID_TRANSITION_MESSAGE)
      expect(showToast.success).not.toHaveBeenCalled()
    })
  })

  describe('error 404 — BOOKING_NOT_FOUND', () => {
    it('debería mostrar el mensaje de BOOKING_NOT_FOUND y revalidar vía refetch, sin mutar items localmente (SpecBookings.md §5.2)', async () => {
      // Given: PATCH /bookings/:id/cancel rechaza con 404 BOOKING_NOT_FOUND
      ;(cancelBooking as Mock).mockRejectedValue(
        errorWithResponse(404, {
          error: 'BOOKING_NOT_FOUND',
          message: 'Booking not found',
        }),
      )
      const { result } = renderHook(() => useHarness(refetchMock), { wrapper })
      act(() => {
        result.current.bookings.setItems([mockBooking])
      })

      // When: se confirma la cancelación
      await act(async () => {
        await result.current.cancelHook.confirmCancel(mockBooking)
      })

      // Then: se muestra el mensaje fijo de BOOKING_NOT_FOUND y se revalida con refetch
      expect(result.current.cancelHook.errorMessage).toBe(BOOKING_NOT_FOUND_MESSAGE)
      expect(refetchMock).toHaveBeenCalledTimes(1)
      expect(result.current.bookings.items).toEqual([mockBooking])

      // Then: se notifica el mismo mensaje vía showToast.error (FIX-2)
      expect(showToast.error).toHaveBeenCalledWith(BOOKING_NOT_FOUND_MESSAGE)
    })
  })

  describe('otros errores (401/403/500 — cubiertos por el interceptor global)', () => {
    it('no debería fijar ningún mensaje de error propio ni llamar a refetch ante un error genérico (ej. 500)', async () => {
      // Given: PATCH /bookings/:id/cancel rechaza con un error de servidor no relacionado a la FSM
      ;(cancelBooking as Mock).mockRejectedValue(
        errorWithResponse(500, { error: 'INTERNAL_ERROR' }),
      )
      const { result } = renderHook(() => useHarness(refetchMock), { wrapper })
      act(() => {
        result.current.bookings.setItems([mockBooking])
      })

      // When: se confirma la cancelación
      await act(async () => {
        await result.current.cancelHook.confirmCancel(mockBooking)
      })

      // Then: no se muestra ningún mensaje de error propio de este hook, ni se revalida
      expect(result.current.cancelHook.errorMessage).toBeNull()
      expect(refetchMock).not.toHaveBeenCalled()
      expect(result.current.cancelHook.cancellingId).toBeNull()

      // Then: tampoco se dispara ningún toast propio de este hook (401/403/500 los cubre el interceptor global)
      expect(showToast.error).not.toHaveBeenCalled()
      expect(showToast.success).not.toHaveBeenCalled()
    })
  })

  describe('clearError', () => {
    it('debería limpiar errorMessage al invocarlo tras un error previo', async () => {
      // Given: un error 409 previo ya fijó errorMessage
      ;(cancelBooking as Mock).mockRejectedValue(
        errorWithResponse(409, { error: 'INVALID_TRANSITION', message: 'x' }),
      )
      const { result } = renderHook(() => useHarness(refetchMock), { wrapper })
      act(() => {
        result.current.bookings.setItems([mockBooking])
      })
      await act(async () => {
        await result.current.cancelHook.confirmCancel(mockBooking)
      })
      expect(result.current.cancelHook.errorMessage).toBe(INVALID_TRANSITION_MESSAGE)

      // When: se invoca clearError
      act(() => {
        result.current.cancelHook.clearError()
      })

      // Then: errorMessage vuelve a null
      await waitFor(() => {
        expect(result.current.cancelHook.errorMessage).toBeNull()
      })
    })
  })
})
