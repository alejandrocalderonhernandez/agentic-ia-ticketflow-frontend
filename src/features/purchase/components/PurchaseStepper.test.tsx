import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import PurchaseStepper from './PurchaseStepper'
import { PurchaseProvider } from '../providers/PurchaseProvider'
import { getEvents } from '../../../api/endpoints/eventsApi'
import { useAuth } from '../../../app/providers/AuthProvider'
import { getCurrentUser } from '../../../api/endpoints/usersApi'
import type { Event, GetEventsResponse } from '../../../api/endpoints/eventsApi'
import type { CurrentUser } from '../../../api/endpoints/usersApi'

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
  getEvents: vi.fn(),
}))

vi.mock('../../../api/endpoints/usersApi', () => ({
  getCurrentUser: vi.fn(),
}))

vi.mock('../../../app/providers/AuthProvider', () => ({
  useAuth: vi.fn(),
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

function renderStepper() {
  return render(
    <PurchaseProvider>
      <PurchaseStepper />
    </PurchaseProvider>,
  )
}

/** Retorna [contenedor del Paso 1, contenedor del Paso 2] con sus clases CSS de paso. */
function getStepContainers(container: HTMLElement) {
  const [step1, step2] = Array.from(
    container.querySelectorAll('.purchase-stepper-step'),
  ) as HTMLElement[]
  return { step1, step2 }
}

function isHidden(step: HTMLElement) {
  return step.classList.contains('purchase-stepper-step-hidden')
}

describe('PurchaseStepper', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const responseData: GetEventsResponse = { data: [mockEvent] }
    ;(getEvents as Mock).mockResolvedValue(responseData)
    ;(useAuth as Mock).mockReturnValue({
      user: mockUser,
      isAuthenticated: true,
      setUser: vi.fn(),
      resetUser: vi.fn(),
    })
    ;(getCurrentUser as Mock).mockResolvedValue(mockUser)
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

  it('no debería repetir la llamada a GET /events al volver del Paso 2 al Paso 1 (SpecPurchase.md §5, el Paso 1 permanece montado)', async () => {
    // Given: el usuario ya avanzó al Paso 2 y regresó al Paso 1
    const { container } = renderStepper()
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Bad Liebre/i })).toBeInTheDocument()
    })
    expect(getEvents).toHaveBeenCalledTimes(1)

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

    // Then: getEvents (GET /events) no se vuelve a llamar — EventSelector nunca se desmontó
    const { step1: step1After } = getStepContainers(container)
    expect(isHidden(step1After)).toBe(false)
    expect(getEvents).toHaveBeenCalledTimes(1)
  })
})
