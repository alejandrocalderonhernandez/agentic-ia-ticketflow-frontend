import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import type { ReactNode } from 'react'
import { renderHook, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useConfirmationStep } from './useConfirmationStep'
import { usePurchase } from '../providers/PurchaseProvider'
import type { Booking } from '../../../api/endpoints/bookingsApi'

const navigateMock = vi.fn()

/**
 * Mismo patrón de mock de `useNavigate` que `useLogout.test.tsx`
 * (react-router-dom real salvo `useNavigate`).
 */
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return {
    ...actual,
    useNavigate: () => navigateMock,
  }
})

vi.mock('../providers/PurchaseProvider', () => ({
  usePurchase: vi.fn(),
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

function wrapper({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}

describe('useConfirmationStep', () => {
  const resetPurchaseMock = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    ;(usePurchase as Mock).mockReturnValue({
      paymentResult: mockBooking,
      resetPurchase: resetPurchaseMock,
    })
  })

  it('debería exponer paymentResult tal cual viene del slice purchase, sin fetch adicional (SpecPurchase.md §1)', () => {
    // Given/When: el hook se monta con paymentResult ya poblado en el slice
    const { result } = renderHook(
      () => useConfirmationStep({ onBuyAnother: vi.fn() }),
      { wrapper },
    )

    // Then: se expone el mismo dato, sin transformarlo
    expect(result.current.paymentResult).toEqual(mockBooking)
  })

  it('debería navegar a /bookings al invocar handleViewTickets', () => {
    // Given: el hook montado
    const { result } = renderHook(
      () => useConfirmationStep({ onBuyAnother: vi.fn() }),
      { wrapper },
    )

    // When: se invoca handleViewTickets ("View my tickets")
    act(() => {
      result.current.handleViewTickets()
    })

    // Then: se navega a /bookings
    expect(navigateMock).toHaveBeenCalledWith('/bookings')
  })

  it('debería llamar a resetPurchase e invocar el callback onBuyAnother al invocar handleBuyAnother', () => {
    // Given: el hook montado con un callback onBuyAnother provisto por el stepper
    const onBuyAnother = vi.fn()
    const { result } = renderHook(
      () => useConfirmationStep({ onBuyAnother }),
      { wrapper },
    )

    // When: se invoca handleBuyAnother ("Buy another")
    act(() => {
      result.current.handleBuyAnother()
    })

    // Then: se reinicia el slice purchase y se ejecuta el callback de vuelta al Paso 1
    expect(resetPurchaseMock).toHaveBeenCalledTimes(1)
    expect(onBuyAnother).toHaveBeenCalledTimes(1)
  })

  it('debería invocar resetPurchase antes que onBuyAnother (orden de la operación)', () => {
    // Given: el hook montado, con un spy que registra el orden de invocación
    const callOrder: string[] = []
    resetPurchaseMock.mockImplementation(() => callOrder.push('resetPurchase'))
    const onBuyAnother = vi.fn(() => callOrder.push('onBuyAnother'))
    const { result } = renderHook(
      () => useConfirmationStep({ onBuyAnother }),
      { wrapper },
    )

    // When: se invoca handleBuyAnother
    act(() => {
      result.current.handleBuyAnother()
    })

    // Then: resetPurchase se invoca antes que el callback de navegación del stepper
    expect(callOrder).toEqual(['resetPurchase', 'onBuyAnother'])
  })

  it('no debería llamar a resetPurchase ni al callback cuando solo se invoca handleViewTickets', () => {
    // Given: el hook montado con un callback onBuyAnother espiable
    const onBuyAnother = vi.fn()
    const { result } = renderHook(
      () => useConfirmationStep({ onBuyAnother }),
      { wrapper },
    )

    // When: se invoca únicamente handleViewTickets
    act(() => {
      result.current.handleViewTickets()
    })

    // Then: no se dispara ningún efecto del flujo de "Buy another"
    expect(resetPurchaseMock).not.toHaveBeenCalled()
    expect(onBuyAnother).not.toHaveBeenCalled()
  })
})
