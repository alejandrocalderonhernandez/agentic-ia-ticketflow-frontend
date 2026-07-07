import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import BookingsPage from './BookingsPage'

/**
 * BookingsPage solo monta BookingsProvider + BookingsList (mismo criterio
 * que PurchasePage.tsx) — se verifica únicamente que el árbol se monta
 * correctamente y que el slice queda disponible para sus hijos, sin
 * golpear el backend real.
 */
vi.mock('../../../api/endpoints/bookingsApi', () => ({
  getBookings: vi.fn().mockReturnValue(new Promise(() => {})),
  cancelBooking: vi.fn(),
}))

describe('BookingsPage', () => {
  it('debería montar BookingsList envuelto en BookingsProvider sin lanzar errores', () => {
    // Given/When: se renderiza la pantalla completa
    render(
      <MemoryRouter>
        <BookingsPage />
      </MemoryRouter>,
    )

    // Then: se renderiza el heading de My Bookings, provisto por el slice
    expect(screen.getByRole('heading', { name: 'My bookings' })).toBeInTheDocument()
  })
})
