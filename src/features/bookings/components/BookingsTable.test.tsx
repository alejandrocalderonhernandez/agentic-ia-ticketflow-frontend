import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import BookingsTable from './BookingsTable'
import type { Booking } from '../../../api/endpoints/bookingsApi'

/**
 * BookingsTable es un componente de UI puro (Context.md §5.5, SpecBookings.md
 * §4.2): la regla de "qué status puede cancelarse" es de negocio, pero
 * viene dictada por el backend/FSM — aquí solo se verifica que la UI
 * refleje correctamente esa condición ya resuelta, sin duplicar la FSM.
 */
function mockBooking(overrides: Partial<Booking> = {}): Booking {
  return {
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
    ...overrides,
  }
}

function renderTable(overrides: Partial<Parameters<typeof BookingsTable>[0]> = {}) {
  const onCancelClick = vi.fn()
  const utils = render(
    <BookingsTable items={[]} cancellingId={null} onCancelClick={onCancelClick} {...overrides} />,
  )
  return { onCancelClick, ...utils }
}

describe('BookingsTable', () => {
  it('debería renderizar una fila por cada booking con su información principal (evento, fecha, asiento, total, estado)', () => {
    // Given/When: se renderiza con dos bookings
    renderTable({
      items: [
        mockBooking(),
        mockBooking({ id: 'TF-002', eventName: 'Coldplay', eventDate: '2026-03-20' }),
      ],
    })

    // Then: cada fila muestra su información
    expect(screen.getByText('Bad Liebre')).toBeInTheDocument()
    expect(screen.getByText('Coldplay')).toBeInTheDocument()
    expect(screen.getByText('2025-02-15 · 21:00')).toBeInTheDocument()
    expect(screen.getByText('2026-03-20 · 21:00')).toBeInTheDocument()
    expect(screen.getAllByText('Fila 1 · Columna 2 · VIP')).toHaveLength(2)
    expect(screen.getAllByText('USD 158.00')).toHaveLength(2)
  })

  it('debería mostrar el botón Cancelar cuando el status es confirmed o pending', () => {
    // Given/When: se renderiza con un booking confirmed y otro pending
    renderTable({
      items: [
        mockBooking({ id: 'TF-001', status: 'confirmed' }),
        mockBooking({ id: 'TF-002', status: 'pending' }),
      ],
    })

    // Then: ambos muestran el botón de cancelar
    expect(screen.getAllByRole('button', { name: 'Cancelar' })).toHaveLength(2)
  })

  it('no debería mostrar el botón Cancelar cuando el status es cancelled (Booking State Machine, Context.md §6.3)', () => {
    // Given/When: se renderiza con un booking ya cancelado
    renderTable({ items: [mockBooking({ status: 'cancelled' })] })

    // Then: no hay botón de cancelar disponible
    expect(screen.queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument()
  })

  it('debería invocar onCancelClick con el booking correspondiente al hacer click en Cancelar', () => {
    // Given: un booking cancelable renderizado
    const booking = mockBooking()
    const { onCancelClick } = renderTable({ items: [booking] })

    // When: se hace click en el botón Cancelar
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))

    // Then: se invoca el handler con el booking exacto
    expect(onCancelClick).toHaveBeenCalledWith(booking)
  })

  it('debería deshabilitar el botón y mostrar "Cancelando..." cuando cancellingId coincide con el id del booking', () => {
    // Given/When: se renderiza con cancellingId apuntando al booking en curso
    renderTable({ items: [mockBooking({ id: 'TF-001' })], cancellingId: 'TF-001' })

    // Then: el botón muestra el estado de cancelación en curso y está deshabilitado
    const button = screen.getByRole('button', { name: 'Cancelando...' })
    expect(button).toBeDisabled()
  })

  it('no debería renderizar ninguna fila cuando items está vacío', () => {
    // Given/When: se renderiza sin bookings
    renderTable({ items: [] })

    // Then: no hay filas de datos en la tabla
    expect(screen.queryAllByRole('row')).toHaveLength(1) // solo el header
  })
})
