import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import CancelBookingModal from './CancelBookingModal'
import type { Booking } from '../../../api/endpoints/bookingsApi'

/**
 * CancelBookingModal es un componente de UI puro (Context.md §5.5,
 * SpecBookings.md §5.2): solo se muestra cuando hay un `booking` pendiente
 * de confirmar; el estado de "qué booking está por cancelarse" y la
 * llamada HTTP viven fuera de este componente (BookingsList.tsx /
 * useCancelBooking, ya cubiertos en sus propios tests).
 */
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

describe('CancelBookingModal', () => {
  it('no debería renderizar nada cuando booking es null', () => {
    // Given/When: se renderiza sin ningún booking pendiente de confirmar
    const { container } = render(
      <CancelBookingModal booking={null} onConfirm={vi.fn()} onDismiss={vi.fn()} />,
    )

    // Then: no se renderiza ningún nodo
    expect(container).toBeEmptyDOMElement()
  })

  it('debería mostrar el texto literal de confirmación cuando hay un booking (Context.md §5.5)', () => {
    // Given/When: se renderiza con un booking pendiente de confirmar
    render(<CancelBookingModal booking={mockBooking} onConfirm={vi.fn()} onDismiss={vi.fn()} />)

    // Then: se muestra el texto exacto documentado
    expect(
      screen.getByText('¿Seguro que quieres cancelar esta reservación?'),
    ).toBeInTheDocument()
  })

  it('debería invocar onConfirm al hacer click en "Sí, cancelar"', () => {
    // Given: el modal renderizado
    const onConfirm = vi.fn()
    render(<CancelBookingModal booking={mockBooking} onConfirm={onConfirm} onDismiss={vi.fn()} />)

    // When: se confirma la cancelación
    fireEvent.click(screen.getByRole('button', { name: 'Sí, cancelar' }))

    // Then: se invoca onConfirm
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('debería invocar onDismiss al hacer click en "No, volver"', () => {
    // Given: el modal renderizado
    const onDismiss = vi.fn()
    render(<CancelBookingModal booking={mockBooking} onConfirm={vi.fn()} onDismiss={onDismiss} />)

    // When: se cancela el modal
    fireEvent.click(screen.getByRole('button', { name: 'No, volver' }))

    // Then: se invoca onDismiss
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('debería invocar onDismiss al hacer click en el overlay (fuera del diálogo)', () => {
    // Given: el modal renderizado
    const onDismiss = vi.fn()
    render(<CancelBookingModal booking={mockBooking} onConfirm={vi.fn()} onDismiss={onDismiss} />)

    // When: se hace click en el overlay
    fireEvent.click(screen.getByRole('presentation'))

    // Then: se invoca onDismiss
    expect(onDismiss).toHaveBeenCalledTimes(1)
  })

  it('no debería invocar onDismiss al hacer click dentro del diálogo (stopPropagation)', () => {
    // Given: el modal renderizado
    const onDismiss = vi.fn()
    render(<CancelBookingModal booking={mockBooking} onConfirm={vi.fn()} onDismiss={onDismiss} />)

    // When: se hace click dentro del contenido del diálogo (no en los botones)
    fireEvent.click(screen.getByRole('dialog'))

    // Then: el click no se propaga al overlay, por lo que no se invoca onDismiss
    expect(onDismiss).not.toHaveBeenCalled()
  })
})
