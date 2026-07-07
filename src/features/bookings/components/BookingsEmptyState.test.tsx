import { describe, it, expect, vi } from 'vitest'
import type { ReactNode } from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import BookingsEmptyState from './BookingsEmptyState'

const navigateMock = vi.fn()

/**
 * Mismo patrón de mock de `useNavigate` que `useConfirmationStep.test.tsx`
 * (react-router-dom real salvo `useNavigate`).
 */
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return {
    ...actual,
    useNavigate: () => navigateMock,
  }
})

function wrapper({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}

describe('BookingsEmptyState', () => {
  it('debería mostrar el mensaje y la ilustración del estado vacío (SpecBookings.md §4.1, Context.md §5.5)', () => {
    // Given/When: se renderiza el estado vacío
    render(<BookingsEmptyState />, { wrapper })

    // Then: se muestra el texto literal documentado
    expect(screen.getByText('Aún no tienes reservaciones')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Buy your first ticket' })).toBeInTheDocument()
  })

  it('debería navegar a /buy al hacer click en "Buy your first ticket" (Context.md §5.5)', () => {
    // Given: el estado vacío renderizado
    navigateMock.mockClear()
    render(<BookingsEmptyState />, { wrapper })

    // When: se hace click en el CTA
    fireEvent.click(screen.getByRole('button', { name: 'Buy your first ticket' }))

    // Then: se navega al Purchase Flow
    expect(navigateMock).toHaveBeenCalledWith('/buy')
  })
})
