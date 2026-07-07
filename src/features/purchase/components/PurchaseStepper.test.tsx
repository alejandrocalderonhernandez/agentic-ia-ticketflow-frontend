import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import PurchaseStepper from './PurchaseStepper'
import { PurchaseProvider } from '../providers/PurchaseProvider'
import { getEventsPaginated, getEventSeats } from '../../../api/endpoints/eventsApi'
import { useAuth } from '../../../app/providers/AuthProvider'
import { getCurrentUser } from '../../../api/endpoints/usersApi'
import { processPayment } from '../../../api/endpoints/paymentApi'
import { createBooking } from '../../../api/endpoints/bookingsApi'
import type {
  Event,
  EventSeatsResponse,
  GetEventsPaginatedResponse,
} from '../../../api/endpoints/eventsApi'
import type { CurrentUser } from '../../../api/endpoints/usersApi'
import type { ProcessPaymentResponse } from '../../../api/endpoints/paymentApi'
import type { Booking } from '../../../api/endpoints/bookingsApi'

/**
 * PurchaseStepper sí tiene lógica propia (la guarda de transición
 * Paso1->Paso2 y que ambos pasos permanecen montados, SpecPurchase.md §1,
 * §5). Se ejercita con el árbol real (EventSelector, ContactDetailsForm,
 * PurchaseProvider), mockeando solo las llamadas HTTP de las que dependen
 * sus hooks internos, para verificar el comportamiento end-to-end del
 * stepper sin repetir aquí la lógica de negocio ya cubierta en
 * useEventSelector.test.ts y useContactDetailsForm.test.tsx.
 *
 * Nota: el ocultamiento entre pasos se aplica vía la clase CSS
 * `purchase-stepper-step-hidden` (ver PurchaseStepper.tsx / .css), pero
 * Vitest no procesa hojas de estilo reales en jsdom — por eso las
 * aserciones de "paso activo" se hacen inspeccionando esa clase
 * directamente (`getStepContainers`) en vez de `toBeVisible()`.
 */
vi.mock('../../../api/endpoints/eventsApi', () => ({
  getEventsPaginated: vi.fn(),
  getEventSeats: vi.fn(),
}))

vi.mock('../../../api/endpoints/usersApi', () => ({
  getCurrentUser: vi.fn(),
}))

vi.mock('../../../app/providers/AuthProvider', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../../../api/endpoints/paymentApi', () => ({
  processPayment: vi.fn(),
}))

vi.mock('../../../api/endpoints/bookingsApi', () => ({
  createBooking: vi.fn(),
}))

const mockEvent: Event = {
  id: 'evt-001',
  venueId: 'ven-001',
  name: 'Bad Liebre',
  date: '2025-02-15',
  time: '21:00',
  location: 'Ciudad de México, México',
  imageUrl: 'https://example.com/bad-liebre.png',
  basePrice: 150,
  currency: 'USD',
}

const mockUser: CurrentUser = {
  id: 'usr-001',
  name: 'Sofía',
  lastname: 'Hernández',
  email: 'sofia.hernandez@ticketflow.com',
  phone: '+525511223344',
}

const mockEventSeatsResponse: EventSeatsResponse = {
  eventId: 'evt-001',
  venueType: 'flat',
  zones: [{ id: 'zon-001', name: 'VIP', color: '#e94560', price: 150 }],
  seats: [
    { seatId: 'sea-001', row: 1, col: 1, zone: 'zon-001', status: 'available' },
  ],
}

const mockPaymentResponse: ProcessPaymentResponse = {
  transactionId: 'txn-583921',
  status: 'approved',
  message: 'Payment approved',
  processedAt: '2026-07-04 15:31:00',
}

const mockBooking: Booking = {
  id: 'TF-583921',
  status: 'confirmed',
  total: 158,
  currency: 'USD',
  contactEmail: mockUser.email,
  paymentMethod: 'card',
  transactionId: 'txn-583921',
  createdAt: '2026-07-04 15:31:00',
  cancelledAt: null,
  eventId: mockEvent.id,
  eventName: mockEvent.name,
  eventDate: mockEvent.date,
  eventTime: mockEvent.time,
  location: mockEvent.location,
  seatId: 'sea-001',
  row: 1,
  col: 1,
  zone: 'VIP',
}

function renderStepper() {
  return render(
    <MemoryRouter>
      <PurchaseProvider>
        <PurchaseStepper />
      </PurchaseProvider>
    </MemoryRouter>,
  )
}

/** Retorna [contenedor del Paso 1, Paso 2, Paso 3, Paso 4, Paso 5] con sus clases CSS de paso. */
function getStepContainers(container: HTMLElement) {
  const [step1, step2, step3, step4, step5] = Array.from(
    container.querySelectorAll('.purchase-stepper-step'),
  ) as HTMLElement[]
  return { step1, step2, step3, step4, step5 }
}

function isHidden(step: HTMLElement) {
  return step.classList.contains('purchase-stepper-step-hidden')
}

/**
 * Avanza el stepper hasta el Paso 3: selecciona el evento en el Paso 1 y
 * envía el Paso 2 ya prellenado con `mockUser` (SpecPurchase.md §1, §3).
 */
async function advanceToStep3(container: HTMLElement) {
  await waitFor(() => {
    expect(screen.getByRole('button', { name: /Bad Liebre/i })).toBeInTheDocument()
  })
  const { step1 } = getStepContainers(container)
  fireEvent.click(within(step1).getByRole('button', { name: /Bad Liebre/i }))
  fireEvent.click(within(step1).getByRole('button', { name: 'Next' }))

  await waitFor(() => {
    const { step2 } = getStepContainers(container)
    expect(isHidden(step2)).toBe(false)
  })
  const { step2 } = getStepContainers(container)
  await waitFor(() => {
    expect(within(step2).getByLabelText('First name')).toHaveValue(mockUser.name)
  })
  fireEvent.click(within(step2).getByRole('button', { name: 'Next' }))

  await waitFor(() => {
    const { step3 } = getStepContainers(container)
    expect(isHidden(step3)).toBe(false)
  })
}

/**
 * Avanza el stepper hasta el Paso 4: continúa desde `advanceToStep3`,
 * selecciona el único asiento disponible y confirma la selección
 * (SpecPurchase.md §1, TF-7).
 */
async function advanceToStep4(container: HTMLElement) {
  await advanceToStep3(container)
  const { step3 } = getStepContainers(container)
  const seat = await within(step3).findByRole('button', {
    name: 'Fila 1, columna 1',
  })
  fireEvent.click(seat)
  await waitFor(() => {
    expect(within(step3).getByRole('button', { name: 'Next' })).toBeEnabled()
  })
  fireEvent.click(within(step3).getByRole('button', { name: 'Next' }))

  await waitFor(() => {
    const { step4 } = getStepContainers(container)
    expect(isHidden(step4)).toBe(false)
  })
}

describe('PurchaseStepper', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const responseData: GetEventsPaginatedResponse = {
      data: [mockEvent],
      pagination: { page: 1, limit: 6, total: 1, totalPages: 1 },
    }
    ;(getEventsPaginated as Mock).mockResolvedValue(responseData)
    ;(useAuth as Mock).mockReturnValue({
      user: mockUser,
      isAuthenticated: true,
      setUser: vi.fn(),
      resetUser: vi.fn(),
    })
    ;(getCurrentUser as Mock).mockResolvedValue(mockUser)
    ;(getEventSeats as Mock).mockResolvedValue(mockEventSeatsResponse)
    ;(processPayment as Mock).mockResolvedValue(mockPaymentResponse)
    ;(createBooking as Mock).mockResolvedValue(mockBooking)
  })

  it('debería mostrar el Paso 1 (Selecciona un evento) visible y el Paso 2 oculto al montar', async () => {
    // Given/When: se monta el stepper
    const { container } = renderStepper()

    // Then: el Paso 1 es visible por defecto y el Paso 2 permanece oculto
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Bad Liebre/i })).toBeInTheDocument()
    })
    const { step1, step2 } = getStepContainers(container)
    expect(isHidden(step1)).toBe(false)
    expect(isHidden(step2)).toBe(true)
  })

  it('no debería avanzar al Paso 2 cuando no hay ningún evento seleccionado (guarda de salida del Paso 1)', async () => {
    // Given: el Paso 1 ya cargó sus eventos, sin ninguno seleccionado
    const { container } = renderStepper()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Bad Liebre/i })).toBeInTheDocument()
    })
    const { step1 } = getStepContainers(container)

    // When: se hace click en Next sin seleccionar un evento (el botón está disabled)
    const nextButton = within(step1).getByRole('button', { name: 'Next' })
    expect(nextButton).toBeDisabled()
    fireEvent.click(nextButton)

    // Then: el stepper permanece en el Paso 1
    const { step1: step1After, step2: step2After } = getStepContainers(container)
    expect(isHidden(step1After)).toBe(false)
    expect(isHidden(step2After)).toBe(true)
  })

  it('debería avanzar al Paso 2 cuando ya hay un evento seleccionado', async () => {
    // Given: el Paso 1 ya cargó sus eventos
    const { container } = renderStepper()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Bad Liebre/i })).toBeInTheDocument()
    })
    const { step1 } = getStepContainers(container)

    // When: se selecciona el evento y se hace click en Next
    fireEvent.click(within(step1).getByRole('button', { name: /Bad Liebre/i }))
    fireEvent.click(within(step1).getByRole('button', { name: 'Next' }))

    // Then: el stepper avanza al Paso 2
    await waitFor(() => {
      const { step2 } = getStepContainers(container)
      expect(isHidden(step2)).toBe(false)
    })
    const { step1: step1After } = getStepContainers(container)
    expect(isHidden(step1After)).toBe(true)
  })

  it('debería volver a mostrar el Paso 1 (con el evento aún seleccionado) al hacer click en Back desde el Paso 2', async () => {
    // Given: el usuario ya avanzó al Paso 2 con un evento seleccionado
    const { container } = renderStepper()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Bad Liebre/i })).toBeInTheDocument()
    })
    const { step1 } = getStepContainers(container)
    fireEvent.click(within(step1).getByRole('button', { name: /Bad Liebre/i }))
    fireEvent.click(within(step1).getByRole('button', { name: 'Next' }))
    await waitFor(() => {
      const { step2 } = getStepContainers(container)
      expect(isHidden(step2)).toBe(false)
    })

    // When: se hace click en Back
    const { step2: step2Current } = getStepContainers(container)
    fireEvent.click(within(step2Current).getByRole('button', { name: 'Back' }))

    // Then: el Paso 1 vuelve a mostrarse y conserva el evento ya seleccionado
    const { step1: step1After, step2: step2After } = getStepContainers(container)
    expect(isHidden(step1After)).toBe(false)
    expect(isHidden(step2After)).toBe(true)
    const eventCard = within(step1After).getByRole('button', {
      name: /Bad Liebre/i,
    })
    expect(eventCard).toHaveAttribute('aria-pressed', 'true')
  })

  it('no debería repetir la llamada a GET /events/paginated al volver del Paso 2 al Paso 1 (SpecPurchase.md §5, el Paso 1 permanece montado)', async () => {
    // Given: el usuario ya avanzó al Paso 2 y regresó al Paso 1
    const { container } = renderStepper()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Bad Liebre/i })).toBeInTheDocument()
    })
    expect(getEventsPaginated).toHaveBeenCalledTimes(1)

    const { step1 } = getStepContainers(container)
    fireEvent.click(within(step1).getByRole('button', { name: /Bad Liebre/i }))
    fireEvent.click(within(step1).getByRole('button', { name: 'Next' }))
    await waitFor(() => {
      const { step2 } = getStepContainers(container)
      expect(isHidden(step2)).toBe(false)
    })

    // When: se vuelve al Paso 1
    const { step2: step2Current } = getStepContainers(container)
    fireEvent.click(within(step2Current).getByRole('button', { name: 'Back' }))

    // Then: getEventsPaginated (GET /events/paginated) no se vuelve a llamar — EventSelector nunca se desmontó
    const { step1: step1After } = getStepContainers(container)
    expect(isHidden(step1After)).toBe(false)
    expect(getEventsPaginated).toHaveBeenCalledTimes(1)
  })

  it('debería avanzar del Paso 2 al Paso 3 al enviar el formulario ya completo (SpecSeatMap.md, TF-6)', async () => {
    // Given: el stepper montado, listo para avanzar
    const { container } = renderStepper()

    // When: se selecciona el evento y se completa el Paso 2
    await advanceToStep3(container)

    // Then: el Paso 3 (Seleccionar Asiento) queda visible y los Pasos 1-2 ocultos
    const { step1, step2, step3 } = getStepContainers(container)
    expect(isHidden(step1)).toBe(true)
    expect(isHidden(step2)).toBe(true)
    expect(isHidden(step3)).toBe(false)
    await waitFor(() => {
      expect(screen.getByText('Selecciona tu asiento')).toBeInTheDocument()
    })
  })

  it('debería volver a mostrar el Paso 2 al hacer click en Back desde el Paso 3', async () => {
    // Given: el usuario ya avanzó hasta el Paso 3
    const { container } = renderStepper()
    await advanceToStep3(container)
    const { step3 } = getStepContainers(container)
    await waitFor(() => {
      expect(
        within(step3).queryByText('Cargando mapa de asientos...'),
      ).not.toBeInTheDocument()
    })

    // When: se hace click en Back
    fireEvent.click(within(step3).getByRole('button', { name: 'Back' }))

    // Then: el Paso 2 vuelve a mostrarse y el Paso 3 queda oculto
    const { step2: step2After, step3: step3After } = getStepContainers(container)
    expect(isHidden(step2After)).toBe(false)
    expect(isHidden(step3After)).toBe(true)
  })

  it('no debería poder avanzar sin haber elegido un asiento: el botón Next del Paso 3 permanece deshabilitado', async () => {
    // Given: el usuario ya avanzó hasta el Paso 3, sin seleccionar ningún asiento
    const { container } = renderStepper()
    await advanceToStep3(container)
    const { step3 } = getStepContainers(container)
    await waitFor(() => {
      expect(
        within(step3).getByRole('button', { name: 'Fila 1, columna 1' }),
      ).toBeInTheDocument()
    })

    // Then: el botón Next está deshabilitado (guarda de salida del Paso 3)
    expect(within(step3).getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('debería avanzar al Paso 4 (Payment) al hacer click en Next con un asiento ya seleccionado (SpecPurchase.md §1, TF-7)', async () => {
    // Given: el usuario ya avanzó hasta el Paso 3 y seleccionó un asiento
    const { container } = renderStepper()
    await advanceToStep3(container)
    const { step3 } = getStepContainers(container)
    const seat = await within(step3).findByRole('button', {
      name: 'Fila 1, columna 1',
    })
    fireEvent.click(seat)
    await waitFor(() => {
      expect(within(step3).getByRole('button', { name: 'Next' })).toBeEnabled()
    })

    // When: se hace click en Next (confirmSeatSelection)
    fireEvent.click(within(step3).getByRole('button', { name: 'Next' }))

    // Then: el stepper avanza al Paso 4 (Payment) — los Pasos 1-3 quedan ocultos
    await waitFor(() => {
      const { step4 } = getStepContainers(container)
      expect(isHidden(step4)).toBe(false)
    })
    const { step1: step1After, step2: step2After, step3: step3After } =
      getStepContainers(container)
    expect(isHidden(step1After)).toBe(true)
    expect(isHidden(step2After)).toBe(true)
    expect(isHidden(step3After)).toBe(true)
  })

  it('debería permanecer en el Paso 3 al hacer click en Next sin ningún asiento seleccionado (guarda de salida, sin Paso 4)', async () => {
    // Given: el usuario ya avanzó hasta el Paso 3, sin seleccionar ningún asiento
    const { container } = renderStepper()
    await advanceToStep3(container)
    const { step3 } = getStepContainers(container)
    await within(step3).findByRole('button', { name: 'Fila 1, columna 1' })
    const nextButton = within(step3).getByRole('button', { name: 'Next' })
    expect(nextButton).toBeDisabled()

    // When: se intenta hacer click en Next (deshabilitado)
    fireEvent.click(nextButton)

    // Then: el stepper permanece en el Paso 3
    const { step3: step3After } = getStepContainers(container)
    expect(isHidden(step3After)).toBe(false)
  })

  it('no debería repetir la llamada a GET /events/:id/seats al volver del Paso 3 al Paso 2 (SeatMapSelector permanece montado)', async () => {
    // Given: el usuario ya avanzó hasta el Paso 3
    const { container } = renderStepper()
    await advanceToStep3(container)
    const { step3 } = getStepContainers(container)
    await within(step3).findByRole('button', { name: 'Fila 1, columna 1' })
    expect(getEventSeats).toHaveBeenCalledTimes(1)

    // When: se vuelve al Paso 2 y se avanza de nuevo al Paso 3
    fireEvent.click(within(step3).getByRole('button', { name: 'Back' }))
    const { step2: step2Current } = getStepContainers(container)
    fireEvent.click(within(step2Current).getByRole('button', { name: 'Next' }))

    // Then: getEventSeats no se vuelve a llamar — SeatMapSelector nunca se desmontó
    await waitFor(() => {
      const { step3: step3After } = getStepContainers(container)
      expect(isHidden(step3After)).toBe(false)
    })
    expect(getEventSeats).toHaveBeenCalledTimes(1)
  })

  it('debería volver a mostrar el Paso 3 al hacer click en Back desde el Paso 4 (SpecPurchase.md §1)', async () => {
    // Given: el usuario ya avanzó hasta el Paso 4 (Payment)
    const { container } = renderStepper()
    await advanceToStep4(container)
    const { step4 } = getStepContainers(container)

    // When: se hace click en Back
    fireEvent.click(within(step4).getByRole('button', { name: 'Back' }))

    // Then: el Paso 3 vuelve a mostrarse y el Paso 4 queda oculto
    const { step3: step3After, step4: step4After } = getStepContainers(container)
    expect(isHidden(step3After)).toBe(false)
    expect(isHidden(step4After)).toBe(true)
  })

  it('debería avanzar al Paso 5 (Confirmation) cuando el pago con tarjeta es aprobado y el booking se crea exitosamente (SpecPurchase.md §1, §6)', async () => {
    // Given: el usuario ya avanzó hasta el Paso 4 (Payment)
    const { container } = renderStepper()
    await advanceToStep4(container)
    const { step4 } = getStepContainers(container)

    // When: se completa el formulario de tarjeta con datos válidos y se envía
    fireEvent.change(within(step4).getByLabelText('Card number'), {
      target: { value: '4111111111111111' },
    })
    fireEvent.change(within(step4).getByLabelText('Expiration date'), {
      target: { value: '2029-12' },
    })
    fireEvent.change(within(step4).getByLabelText('CVV'), {
      target: { value: '123' },
    })
    fireEvent.change(within(step4).getByLabelText('Cardholder name'), {
      target: { value: 'Sofía Hernández' },
    })
    fireEvent.click(within(step4).getByRole('button', { name: 'Pay' }))

    // Then: se procesa el pago, se crea el booking y el stepper avanza al Paso 5
    await waitFor(() => {
      expect(createBooking).toHaveBeenCalledTimes(1)
    })
    await waitFor(() => {
      const { step5 } = getStepContainers(container)
      expect(isHidden(step5)).toBe(false)
    })
    const { step1, step2, step3, step4: step4After } = getStepContainers(container)
    expect(isHidden(step1)).toBe(true)
    expect(isHidden(step2)).toBe(true)
    expect(isHidden(step3)).toBe(true)
    expect(isHidden(step4After)).toBe(true)
    expect(screen.getByText('¡Reservación confirmada!')).toBeInTheDocument()
  })

  it('debería volver a mostrar el Paso 1 con el slice reiniciado al hacer click en "Buy another" desde el Paso 5 (SpecPurchase.md §1, §5.4)', async () => {
    // Given: el usuario ya completó el pago y llegó al Paso 5
    const { container } = renderStepper()
    await advanceToStep4(container)
    const { step4 } = getStepContainers(container)
    fireEvent.change(within(step4).getByLabelText('Card number'), {
      target: { value: '4111111111111111' },
    })
    fireEvent.change(within(step4).getByLabelText('Expiration date'), {
      target: { value: '2029-12' },
    })
    fireEvent.change(within(step4).getByLabelText('CVV'), {
      target: { value: '123' },
    })
    fireEvent.change(within(step4).getByLabelText('Cardholder name'), {
      target: { value: 'Sofía Hernández' },
    })
    fireEvent.click(within(step4).getByRole('button', { name: 'Pay' }))
    await waitFor(() => {
      const { step5 } = getStepContainers(container)
      expect(isHidden(step5)).toBe(false)
    })

    // When: se hace click en "Buy another"
    const { step5 } = getStepContainers(container)
    fireEvent.click(within(step5).getByRole('button', { name: 'Buy another' }))

    // Then: el stepper vuelve a mostrar el Paso 1 y el evento ya no queda seleccionado (slice reiniciado)
    const { step1: step1After, step5: step5After } = getStepContainers(container)
    expect(isHidden(step1After)).toBe(false)
    expect(isHidden(step5After)).toBe(true)
    expect(
      within(step1After).getByRole('button', { name: /Bad Liebre/i }),
    ).toHaveAttribute('aria-pressed', 'false')
  })
})
