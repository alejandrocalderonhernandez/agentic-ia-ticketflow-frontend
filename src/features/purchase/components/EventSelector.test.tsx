import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import EventSelector from './EventSelector'
import { usePurchase } from '../providers/PurchaseProvider'
import { useEventSelector } from '../hooks/useEventSelector'
import type { Event } from '../../../api/endpoints/eventsApi'

/**
 * EventSelector es un componente de UI puro: toda la regla de negocio
 * (fetch de eventos, mutación del slice purchase) vive en useEventSelector
 * y usePurchase, ya cubiertos por sus propios tests. Aquí solo se verifica
 * render básico — qué se muestra/oculta y el estado disabled del botón
 * Next (SpecPurchase.md §1).
 */
vi.mock('../providers/PurchaseProvider', () => ({
  usePurchase: vi.fn(),
}))

vi.mock('../hooks/useEventSelector', () => ({
  useEventSelector: vi.fn(),
}))

const mockEvents: Event[] = [
  {
    id: 'evt-001',
    venueId: 'ven-001',
    name: 'Bad Liebre',
    date: '2025-02-15',
    time: '21:00',
    location: 'Ciudad de México, México',
    imageUrl: 'https://example.com/bad-liebre.png',
    basePrice: 150,
    currency: 'USD',
  },
]

function setupPurchaseMock(selectedEvent: Event | null = null) {
  ;(usePurchase as Mock).mockReturnValue({
    selectedEvent,
    contactDetails: null,
    setSelectedEvent: vi.fn(),
    setContactDetails: vi.fn(),
  })
}

/** Valores por defecto de useEventSelector (FIX-1): sin paginación visible. */
function useEventSelectorMock(overrides: Partial<ReturnType<typeof useEventSelector>>) {
  return {
    events: [],
    isLoading: false,
    error: null,
    page: 1,
    totalPages: 1,
    setPage: vi.fn(),
    ...overrides,
  }
}

describe('EventSelector', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('debería mostrar el mensaje de carga cuando isLoading es true', () => {
    // Given: useEventSelector reporta carga en curso
    setupPurchaseMock()
    ;(useEventSelector as Mock).mockReturnValue(
      useEventSelectorMock({ events: [], isLoading: true, error: null }),
    )

    // When: se renderiza EventSelector
    render(<EventSelector onNext={vi.fn()} />)

    // Then: se muestra el mensaje de carga y no el grid de eventos
    expect(screen.getByText('Cargando eventos...')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Bad Liebre/i })).not.toBeInTheDocument()
  })

  it('debería mostrar el mensaje de error con role alert cuando useEventSelector reporta error', () => {
    // Given: useEventSelector reporta un error de carga
    setupPurchaseMock()
    ;(useEventSelector as Mock).mockReturnValue(
      useEventSelectorMock({
        events: [],
        error: 'No se pudieron cargar los eventos. Intenta nuevamente.',
      }),
    )

    // When: se renderiza EventSelector
    render(<EventSelector onNext={vi.fn()} />)

    // Then: se muestra el mensaje de error accesible vía role alert
    expect(screen.getByRole('alert')).toHaveTextContent(
      'No se pudieron cargar los eventos. Intenta nuevamente.',
    )
  })

  it('debería renderizar la lista de eventos cuando la carga termina sin error', () => {
    // Given: useEventSelector expone la lista de eventos ya cargada
    setupPurchaseMock()
    ;(useEventSelector as Mock).mockReturnValue(
      useEventSelectorMock({ events: mockEvents }),
    )

    // When: se renderiza EventSelector
    render(<EventSelector onNext={vi.fn()} />)

    // Then: se muestra la card del evento con su información
    expect(screen.getByRole('button', { name: /Bad Liebre/i })).toBeInTheDocument()
    expect(screen.getByText(/USD 150/)).toBeInTheDocument()
  })

  it('debería deshabilitar el botón Next cuando no hay ningún evento seleccionado', () => {
    // Given: selectedEvent es null
    setupPurchaseMock(null)
    ;(useEventSelector as Mock).mockReturnValue(
      useEventSelectorMock({ events: mockEvents }),
    )

    // When: se renderiza EventSelector
    render(<EventSelector onNext={vi.fn()} />)

    // Then: el botón Next está deshabilitado (guarda de salida del Paso 1)
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('debería habilitar el botón Next y marcar aria-pressed en la card seleccionada cuando ya hay un evento seleccionado', () => {
    // Given: selectedEvent ya coincide con uno de los eventos listados
    setupPurchaseMock(mockEvents[0])
    ;(useEventSelector as Mock).mockReturnValue(
      useEventSelectorMock({ events: mockEvents }),
    )

    // When: se renderiza EventSelector
    render(<EventSelector onNext={vi.fn()} />)

    // Then: el botón Next está habilitado y la card refleja aria-pressed=true
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
    expect(screen.getByRole('button', { name: /Bad Liebre/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('debería invocar setSelectedEvent al hacer click en una card de evento', () => {
    // Given: la lista de eventos ya cargada
    const setSelectedEventMock = vi.fn()
    ;(usePurchase as Mock).mockReturnValue({
      selectedEvent: null,
      contactDetails: null,
      setSelectedEvent: setSelectedEventMock,
      setContactDetails: vi.fn(),
    })
    ;(useEventSelector as Mock).mockReturnValue(
      useEventSelectorMock({ events: mockEvents }),
    )
    render(<EventSelector onNext={vi.fn()} />)

    // When: se hace click en la card del evento
    fireEvent.click(screen.getByRole('button', { name: /Bad Liebre/i }))

    // Then: se invoca setSelectedEvent con el evento correspondiente
    expect(setSelectedEventMock).toHaveBeenCalledWith(mockEvents[0])
  })

  it('debería invocar onNext al hacer click en el botón Next cuando está habilitado', () => {
    // Given: un evento ya seleccionado, botón Next habilitado
    setupPurchaseMock(mockEvents[0])
    ;(useEventSelector as Mock).mockReturnValue(
      useEventSelectorMock({ events: mockEvents }),
    )
    const onNext = vi.fn()
    render(<EventSelector onNext={onNext} />)

    // When: se hace click en Next
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    // Then: se invoca el callback onNext recibido por props
    expect(onNext).toHaveBeenCalledTimes(1)
  })

  it('debería renderizar la paginación con la página actual y delegar el cambio de página en setPage (FIX-1)', () => {
    // Given: useEventSelector reporta varias páginas de eventos
    const setPageMock = vi.fn()
    setupPurchaseMock()
    ;(useEventSelector as Mock).mockReturnValue(
      useEventSelectorMock({ events: mockEvents, page: 2, totalPages: 4, setPage: setPageMock }),
    )

    // When: se renderiza EventSelector y se hace click en la página 3
    render(<EventSelector onNext={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: '3' }))

    // Then: se delega en setPage con el número de página clickeado
    expect(setPageMock).toHaveBeenCalledWith(3)
  })

  it('no debería renderizar la paginación cuando totalPages es 1 o menos', () => {
    // Given: useEventSelector reporta una sola página
    setupPurchaseMock()
    ;(useEventSelector as Mock).mockReturnValue(
      useEventSelectorMock({ events: mockEvents, page: 1, totalPages: 1 }),
    )

    // When: se renderiza EventSelector
    render(<EventSelector onNext={vi.fn()} />)

    // Then: no se muestra la barra de paginación
    expect(
      screen.queryByRole('navigation', { name: 'Paginación de eventos' }),
    ).not.toBeInTheDocument()
  })
})
