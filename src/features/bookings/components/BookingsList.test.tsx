import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import BookingsList from './BookingsList'
import { useBookings } from '../providers/BookingsProvider'
import { useBookingsFilters } from '../hooks/useBookingsFilters'
import { useBookingsList } from '../hooks/useBookingsList'
import { useCancelBooking } from '../hooks/useCancelBooking'
import type { Booking } from '../../../api/endpoints/bookingsApi'

/**
 * BookingsList es el orquestador de My Bookings. Su única lógica propia es
 * el estado de "qué booking está pendiente de confirmar en el modal" (UI
 * state) — todo lo demás (filtros, fetch, cancelación) ya está cubierto en
 * los tests de useBookingsFilters/useBookingsList/useCancelBooking, por lo
 * que aquí se mockean por completo (mismo patrón de
 * usePaymentForm.test.tsx / PaymentFormHarness).
 */
vi.mock('../providers/BookingsProvider', () => ({
  useBookings: vi.fn(),
}))

vi.mock('../hooks/useBookingsFilters', () => ({
  useBookingsFilters: vi.fn(),
}))

vi.mock('../hooks/useBookingsList', () => ({
  useBookingsList: vi.fn(),
}))

vi.mock('../hooks/useCancelBooking', () => ({
  useCancelBooking: vi.fn(),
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

function setupMocks(
  overrides: Partial<{
    items: Booking[]
    isLoading: boolean
    error: string | null
    errorMessage: string | null
    cancellingId: string | null
  }> = {},
) {
  const refetchMock = vi.fn().mockResolvedValue(undefined)
  const confirmCancelMock = vi.fn().mockResolvedValue(undefined)
  const clearErrorMock = vi.fn()

  ;(useBookings as Mock).mockReturnValue({
    filters: { eventName: '', status: '', dateFrom: '', dateTo: '' },
    page: 1,
    totalPages: 1,
    items: overrides.items ?? [mockBooking],
  })

  ;(useBookingsFilters as Mock).mockReturnValue({
    eventNameDraft: '',
    dateFromDraft: '',
    dateToDraft: '',
    handleEventNameChange: vi.fn(),
    handleStatusChange: vi.fn(),
    handleDateFromChange: vi.fn(),
    handleDateToChange: vi.fn(),
    handlePageChange: vi.fn(),
  })

  ;(useBookingsList as Mock).mockReturnValue({
    isLoading: overrides.isLoading ?? false,
    error: overrides.error ?? null,
    refetch: refetchMock,
  })

  ;(useCancelBooking as Mock).mockReturnValue({
    cancellingId: overrides.cancellingId ?? null,
    errorMessage: overrides.errorMessage ?? null,
    confirmCancel: confirmCancelMock,
    clearError: clearErrorMock,
  })

  return { refetchMock, confirmCancelMock, clearErrorMock }
}

/** BookingsEmptyState (renderizado condicionalmente) usa useNavigate -> requiere un Router. */
function renderBookingsList() {
  return render(
    <MemoryRouter>
      <BookingsList />
    </MemoryRouter>,
  )
}

describe('BookingsList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('debería mostrar la tabla con los bookings vigentes cuando la carga finalizó sin errores', () => {
    // Given/When: se renderiza con items ya cargados
    setupMocks({ items: [mockBooking] })
    renderBookingsList()

    // Then: se muestra la fila del booking
    expect(screen.getByText('Bad Liebre')).toBeInTheDocument()
    expect(screen.queryByText('Cargando tus reservaciones...')).not.toBeInTheDocument()
  })

  it('debería mostrar el estado de carga mientras isLoading es true', () => {
    // Given/When: se renderiza con la carga en curso
    setupMocks({ isLoading: true })
    renderBookingsList()

    // Then: se muestra el mensaje de carga, sin tabla ni estado vacío
    expect(screen.getByText('Cargando tus reservaciones...')).toBeInTheDocument()
  })

  it('debería mostrar el estado vacío cuando no hay error, no está cargando y no hay items (SpecBookings.md §4.1)', () => {
    // Given/When: se renderiza sin bookings
    setupMocks({ items: [] })
    renderBookingsList()

    // Then: se muestra el CTA de estado vacío
    expect(screen.getByText('Aún no tienes reservaciones')).toBeInTheDocument()
  })

  it('debería mostrar el mensaje de error de useBookingsList cuando la carga falla', () => {
    // Given/When: se renderiza con un error de fetch
    setupMocks({ error: 'No se pudieron cargar tus reservaciones. Intenta nuevamente.' })
    renderBookingsList()

    // Then: se muestra el mensaje de error
    expect(
      screen.getByText('No se pudieron cargar tus reservaciones. Intenta nuevamente.'),
    ).toBeInTheDocument()
  })

  it('debería mostrar el banner de error de cancelación cuando useCancelBooking expone errorMessage', () => {
    // Given/When: se renderiza con un error de cancelación vigente
    setupMocks({ errorMessage: 'Esta reserva ya no puede cancelarse en su estado actual.' })
    renderBookingsList()

    // Then: se muestra el banner con el mensaje
    expect(
      screen.getByText('Esta reserva ya no puede cancelarse en su estado actual.'),
    ).toBeInTheDocument()
  })

  it('debería invocar clearError al cerrar el banner de error de cancelación', () => {
    // Given: un banner de error visible
    const { clearErrorMock } = setupMocks({ errorMessage: 'Error de cancelación' })
    renderBookingsList()

    // When: se cierra el banner
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar mensaje de error' }))

    // Then: se invoca clearError
    expect(clearErrorMock).toHaveBeenCalledTimes(1)
  })

  it('debería abrir el modal de confirmación al hacer click en Cancelar sobre un booking (openCancelModal)', () => {
    // Given: la tabla renderizada con un booking cancelable
    setupMocks({ items: [mockBooking] })
    renderBookingsList()

    // When: se hace click en Cancelar
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    // Then: se muestra el modal de confirmación con el texto literal
    expect(
      screen.getByText('¿Seguro que quieres cancelar esta reservación?'),
    ).toBeInTheDocument()
  })

  it('debería cerrar el modal sin cancelar al hacer click en "No, volver" (closeCancelModal)', () => {
    // Given: el modal de confirmación abierto
    const { confirmCancelMock } = setupMocks({ items: [mockBooking] })
    renderBookingsList()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    // When: se descarta el modal
    fireEvent.click(screen.getByRole('button', { name: 'No, volver' }))

    // Then: el modal se cierra y no se invoca confirmCancel
    expect(
      screen.queryByText('¿Seguro que quieres cancelar esta reservación?'),
    ).not.toBeInTheDocument()
    expect(confirmCancelMock).not.toHaveBeenCalled()
  })

  it('debería invocar confirmCancel con el booking pendiente y cerrar el modal al confirmar (handleConfirmCancel)', async () => {
    // Given: el modal de confirmación abierto sobre un booking concreto
    const { confirmCancelMock } = setupMocks({ items: [mockBooking] })
    renderBookingsList()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    // When: se confirma la cancelación
    fireEvent.click(screen.getByRole('button', { name: 'Sí, cancelar' }))

    // Then: se invoca confirmCancel con el booking correcto y el modal se cierra
    await waitFor(() => {
      expect(confirmCancelMock).toHaveBeenCalledWith(mockBooking)
    })
    await waitFor(() => {
      expect(
        screen.queryByText('¿Seguro que quieres cancelar esta reservación?'),
      ).not.toBeInTheDocument()
    })
  })
})
