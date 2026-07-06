import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ConfirmationStep from './ConfirmationStep'
import { useConfirmationStep } from '../hooks/useConfirmationStep'
import type { Booking } from '../../../api/endpoints/bookingsApi'

/**
 * ConfirmationStep es un componente de UI puro: la única regla de negocio
 * del paso (navegación de "View my tickets" y reinicio del slice en "Buy
 * another") vive en useConfirmationStep, ya cubierto por su propio test.
 * Aquí solo se verifica render básico — qué se muestra/oculta según
 * paymentResult y el wiring de los callbacks (SpecPurchase.md §1, §6.3).
 */
vi.mock('../hooks/useConfirmationStep', () => ({
  useConfirmationStep: vi.fn(),
}))

const mockBooking: Booking = {
  id: 'TF-583921',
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

function setupHookMock(
  overrides: Partial<ReturnType<typeof useConfirmationStep>> = {},
) {
  ;(useConfirmationStep as Mock).mockReturnValue({
    paymentResult: mockBooking,
    handleViewTickets: vi.fn(),
    handleBuyAnother: vi.fn(),
    ...overrides,
  })
}

describe('ConfirmationStep', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('no debería renderizar nada cuando paymentResult es null (paso terminal sin datos aún)', () => {
    // Given: el hook reporta paymentResult null
    setupHookMock({ paymentResult: null })

    // When: se renderiza ConfirmationStep
    const { container } = render(<ConfirmationStep onBuyAnother={vi.fn()} />)

    // Then: el componente no renderiza ningún contenido
    expect(container).toBeEmptyDOMElement()
  })

  it('debería renderizar los datos de la reservación cuando paymentResult está poblado', () => {
    // Given: el hook expone el booking ya confirmado (respuesta de POST /bookings)
    setupHookMock()

    // When: se renderiza ConfirmationStep
    render(<ConfirmationStep onBuyAnother={vi.fn()} />)

    // Then: se muestran los datos exactos del booking, sin fetch adicional
    expect(screen.getByText('¡Reservación confirmada!')).toBeInTheDocument()
    expect(screen.getByText(mockBooking.id)).toBeInTheDocument()
    expect(
      screen.getByText(`Tus tickets se enviarán a ${mockBooking.contactEmail}`),
    ).toBeInTheDocument()
    expect(screen.getByText(mockBooking.eventName)).toBeInTheDocument()
    expect(screen.getByText('USD 158.00', { exact: false })).toBeInTheDocument()
  })

  it('debería invocar handleViewTickets al hacer click en "View my tickets"', () => {
    // Given: el hook con handleViewTickets espiable
    const handleViewTicketsMock = vi.fn()
    setupHookMock({ handleViewTickets: handleViewTicketsMock })

    // When: se renderiza ConfirmationStep y se hace click en "View my tickets"
    render(<ConfirmationStep onBuyAnother={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'View my tickets' }))

    // Then: se invoca handleViewTickets expuesto por useConfirmationStep
    expect(handleViewTicketsMock).toHaveBeenCalledTimes(1)
  })

  it('debería invocar handleBuyAnother al hacer click en "Buy another"', () => {
    // Given: el hook con handleBuyAnother espiable
    const handleBuyAnotherMock = vi.fn()
    setupHookMock({ handleBuyAnother: handleBuyAnotherMock })

    // When: se renderiza ConfirmationStep y se hace click en "Buy another"
    render(<ConfirmationStep onBuyAnother={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Buy another' }))

    // Then: se invoca handleBuyAnother expuesto por useConfirmationStep
    expect(handleBuyAnotherMock).toHaveBeenCalledTimes(1)
  })
})
