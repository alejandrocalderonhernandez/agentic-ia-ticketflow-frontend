import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import SeatMapSelector from './SeatMapSelector'
import { usePurchase } from '../providers/PurchaseProvider'
import { getEventSeats } from '../../../api/endpoints/eventsApi'
import type {
  Event,
  EventSeat,
  EventSeatsResponse,
  EventZone,
} from '../../../api/endpoints/eventsApi'

/**
 * SeatMapSelector sí tiene lógica propia relevante (selección de layout
 * según venueType, popover hover/seleccionado, leyenda de zonas, guarda del
 * botón Next) — se ejercita end-to-end con el hook real useSeatMap,
 * mockeando solo getEventSeats (GET /events/:id/seats) y usePurchase (para
 * fijar selectedEvent y espiar setSelectedSeat), mismo criterio que
 * EventSelector.test.tsx / useEventSelector.test.ts. La lógica ya cubierta
 * en useSeatMap.test.ts (fetch, toggleSeat, resolveZone) no se repite aquí.
 */
vi.mock('../../../api/endpoints/eventsApi', () => ({
  getEventSeats: vi.fn(),
}))

vi.mock('../providers/PurchaseProvider', () => ({
  usePurchase: vi.fn(),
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

const mockZones: EventZone[] = [
  { id: 'zon-001', name: 'VIP', color: '#e94560', price: 150 },
  { id: 'zon-002', name: 'General', color: '#2ecc71', price: 80 },
]

const mockSeats: EventSeat[] = [
  { seatId: 'sea-001', row: 1, col: 1, zone: 'zon-001', status: 'available' },
  { seatId: 'sea-002', row: 1, col: 2, zone: 'zon-001', status: 'occupied' },
  { seatId: 'sea-003', row: 2, col: 1, zone: 'zon-002', status: 'available' },
]

function buildResponse(
  overrides: Partial<EventSeatsResponse> = {},
): EventSeatsResponse {
  return {
    eventId: 'evt-001',
    venueType: 'flat',
    zones: mockZones,
    seats: mockSeats,
    ...overrides,
  }
}

function setupPurchaseMock() {
  const setSelectedSeatMock = vi.fn()
  ;(usePurchase as Mock).mockReturnValue({
    selectedEvent: mockEvent,
    contactDetails: null,
    selectedSeat: null,
    setSelectedEvent: vi.fn(),
    setContactDetails: vi.fn(),
    setSelectedSeat: setSelectedSeatMock,
  })
  return setSelectedSeatMock
}

async function renderSelector(onBack = vi.fn(), onNext = vi.fn()) {
  const utils = render(<SeatMapSelector onBack={onBack} onNext={onNext} />)
  await waitFor(() => {
    expect(
      screen.queryByText('Cargando mapa de asientos...'),
    ).not.toBeInTheDocument()
  })
  return { onBack, onNext, ...utils }
}

describe('SeatMapSelector', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('debería mostrar el mensaje de carga mientras el mapa de asientos no ha resuelto', () => {
    // Given: getEventSeats queda pendiente
    setupPurchaseMock()
    ;(getEventSeats as Mock).mockReturnValue(new Promise(() => {}))

    // When: se renderiza SeatMapSelector
    render(<SeatMapSelector onBack={vi.fn()} onNext={vi.fn()} />)

    // Then: se muestra el mensaje de carga y no el mapa
    expect(
      screen.getByText('Cargando mapa de asientos...'),
    ).toBeInTheDocument()
  })

  it('debería mostrar el mensaje de error con role alert cuando el fetch falla', async () => {
    // Given: getEventSeats rechaza
    setupPurchaseMock()
    ;(getEventSeats as Mock).mockRejectedValue(new Error('Network Error'))

    // When: se renderiza SeatMapSelector
    await renderSelector()

    // Then: se muestra el mensaje de error fijo, accesible vía role alert
    expect(screen.getByRole('alert')).toHaveTextContent(
      'No se pudo cargar el mapa de asientos. Intenta nuevamente.',
    )
  })

  it.each([
    ['arena', 'Mapa de asientos, disposición arena'],
    ['halfmoon', 'Mapa de asientos, disposición halfmoon'],
    ['flat', 'Mapa de asientos, disposición flat'],
  ] as const)(
    'debería renderizar el layout %s cuando venueType es "%s" (el mapa corresponde al recinto real del evento)',
    async (venueType, expectedLabel) => {
      // Given: GET /events/:id/seats resuelve con el venueType correspondiente
      setupPurchaseMock()
      ;(getEventSeats as Mock).mockResolvedValue(buildResponse({ venueType }))

      // When: se renderiza SeatMapSelector
      await renderSelector()

      // Then: se renderiza el layout correspondiente a ese venueType
      expect(screen.getByRole('img', { name: expectedLabel })).toBeInTheDocument()
    },
  )

  it('debería renderizar la leyenda de zonas con nombre, color y precio de cada zona', async () => {
    // Given: el mapa ya cargado con dos zonas
    setupPurchaseMock()
    ;(getEventSeats as Mock).mockResolvedValue(buildResponse())

    // When: se renderiza SeatMapSelector
    await renderSelector()

    // Then: la leyenda muestra nombre y precio de cada zona (SpecSeatMap.md §3)
    expect(screen.getByText('VIP')).toBeInTheDocument()
    expect(screen.getByText('150')).toBeInTheDocument()
    expect(screen.getByText('General')).toBeInTheDocument()
    expect(screen.getByText('80')).toBeInTheDocument()
  })

  it('debería deshabilitar el botón Next cuando no hay ningún asiento seleccionado', async () => {
    // Given: el mapa ya cargado sin selección
    setupPurchaseMock()
    ;(getEventSeats as Mock).mockResolvedValue(buildResponse())

    // When: se renderiza SeatMapSelector
    await renderSelector()

    // Then: el botón Next está deshabilitado (guarda de salida del Paso 3)
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('debería distinguir a simple vista disponible/ocupado/seleccionado y permitir seleccionar un asiento available', async () => {
    // Given: el mapa ya cargado con un asiento available, uno occupied
    setupPurchaseMock()
    ;(getEventSeats as Mock).mockResolvedValue(buildResponse())
    await renderSelector()

    const availableSeat = screen.getByRole('button', {
      name: 'Fila 1, columna 1',
    })
    const occupiedSeat = screen.getByRole('button', {
      name: 'Fila 1, columna 2',
    })
    expect(availableSeat).toHaveClass('seat-map-seat-available')
    expect(occupiedSeat).toHaveClass('seat-map-seat-occupied')
    expect(occupiedSeat).toBeDisabled()

    // When: se hace click en el asiento available
    fireEvent.click(availableSeat)

    // Then: el asiento pasa a "seleccionado" y el botón Next se habilita
    await waitFor(() => {
      expect(availableSeat).toHaveClass('seat-map-seat-selected')
    })
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
  })

  it('debería permitir deseleccionar un asiento ya elegido (cambiar de opinión)', async () => {
    // Given: un asiento ya seleccionado
    setupPurchaseMock()
    ;(getEventSeats as Mock).mockResolvedValue(buildResponse())
    await renderSelector()
    const seat = screen.getByRole('button', { name: 'Fila 1, columna 1' })
    fireEvent.click(seat)
    await waitFor(() => expect(seat).toHaveClass('seat-map-seat-selected'))

    // When: se hace click de nuevo sobre el mismo asiento
    fireEvent.click(seat)

    // Then: el asiento vuelve a estar available y Next se deshabilita
    await waitFor(() => {
      expect(seat).toHaveClass('seat-map-seat-available')
    })
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('debería permitir reemplazar la selección eligiendo otro asiento available (cambiar de opinión)', async () => {
    // Given: el asiento sea-001 ya está seleccionado
    setupPurchaseMock()
    ;(getEventSeats as Mock).mockResolvedValue(buildResponse())
    await renderSelector()
    const firstSeat = screen.getByRole('button', { name: 'Fila 1, columna 1' })
    const secondSeat = screen.getByRole('button', { name: 'Fila 2, columna 1' })
    fireEvent.click(firstSeat)
    await waitFor(() => expect(firstSeat).toHaveClass('seat-map-seat-selected'))

    // When: se hace click en otro asiento available
    fireEvent.click(secondSeat)

    // Then: la nueva selección reemplaza a la anterior (selectedSeatId es único valor)
    await waitFor(() => {
      expect(secondSeat).toHaveClass('seat-map-seat-selected')
    })
    expect(firstSeat).toHaveClass('seat-map-seat-available')
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
  })

  it('no debería seleccionar un asiento occupied al hacer click', async () => {
    // Given: el mapa ya cargado
    setupPurchaseMock()
    ;(getEventSeats as Mock).mockResolvedValue(buildResponse())
    await renderSelector()
    const occupiedSeat = screen.getByRole('button', {
      name: 'Fila 1, columna 2',
    })

    // When: se intenta hacer click en el asiento occupied
    fireEvent.click(occupiedSeat)

    // Then: el asiento sigue occupied y Next permanece deshabilitado
    expect(occupiedSeat).toHaveClass('seat-map-seat-occupied')
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('debería mostrar en el popover fila/columna/zona/precio del asiento en hover', async () => {
    // Given: el mapa ya cargado, sin ninguna selección
    setupPurchaseMock()
    ;(getEventSeats as Mock).mockResolvedValue(buildResponse())
    await renderSelector()
    const seat = screen.getByRole('button', { name: 'Fila 1, columna 1' })

    // When: se hace hover sobre el asiento available
    fireEvent.mouseEnter(seat)

    // Then: el popover muestra sus datos (fila, columna, zona, precio)
    expect(screen.getByText('Fila 1 · Columna 1')).toBeInTheDocument()
    expect(screen.getByText('Zona: VIP')).toBeInTheDocument()
    expect(screen.getByText('Precio: 150')).toBeInTheDocument()
  })

  it('debería mostrar en el popover los datos del asiento ya seleccionado cuando no hay hover activo', async () => {
    // Given: un asiento seleccionado y luego el mouse se retira (sin hover)
    setupPurchaseMock()
    ;(getEventSeats as Mock).mockResolvedValue(buildResponse())
    await renderSelector()
    const selectedSeat = screen.getByRole('button', {
      name: 'Fila 2, columna 1',
    })
    fireEvent.mouseEnter(selectedSeat)
    fireEvent.click(selectedSeat)
    fireEvent.mouseLeave(selectedSeat)

    // Then: el popover conserva los datos del asiento ya seleccionado (zona General)
    await waitFor(() => {
      expect(screen.getByText('Fila 2 · Columna 1')).toBeInTheDocument()
    })
    expect(screen.getByText('Zona: General')).toBeInTheDocument()
    expect(screen.getByText('Precio: 80')).toBeInTheDocument()
  })

  it('debería mostrar "—" en zona y precio del popover cuando la zona del asiento no se pudo resolver (caso borde)', async () => {
    // Given: un asiento cuyo zone id no corresponde a ninguna zona conocida
    setupPurchaseMock()
    ;(getEventSeats as Mock).mockResolvedValue(
      buildResponse({
        seats: [
          { seatId: 'sea-001', row: 1, col: 1, zone: 'zon-999', status: 'available' },
        ],
      }),
    )
    await renderSelector()

    // When: se hace hover sobre ese asiento
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Fila 1, columna 1' }))

    // Then: el popover cae al fallback "—" en zona y precio
    expect(screen.getByText('Zona: —')).toBeInTheDocument()
    expect(screen.getByText('Precio: —')).toBeInTheDocument()
  })

  it('no debería mostrar el popover cuando no hay hover ni selección activa', async () => {
    // Given: el mapa ya cargado, sin hover ni selección
    setupPurchaseMock()
    ;(getEventSeats as Mock).mockResolvedValue(buildResponse())

    // When: se renderiza SeatMapSelector
    await renderSelector()

    // Then: no hay ninguna línea de popover visible
    expect(screen.queryByText(/Zona:/)).not.toBeInTheDocument()
  })

  it('debería invocar onBack al hacer click en el botón Back', async () => {
    // Given: el mapa ya cargado
    setupPurchaseMock()
    ;(getEventSeats as Mock).mockResolvedValue(buildResponse())
    const onBack = vi.fn()
    await renderSelector(onBack)

    // When: se hace click en Back
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))

    // Then: se invoca el callback onBack recibido por props
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('debería invocar onNext al hacer click en Next cuando ya hay un asiento seleccionado', async () => {
    // Given: un asiento ya seleccionado, botón Next habilitado
    setupPurchaseMock()
    ;(getEventSeats as Mock).mockResolvedValue(buildResponse())
    const onNext = vi.fn()
    await renderSelector(vi.fn(), onNext)
    const seat = screen.getByRole('button', { name: 'Fila 1, columna 1' })
    fireEvent.click(seat)
    await waitFor(() => expect(seat).toHaveClass('seat-map-seat-selected'))

    // When: se hace click en Next
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    // Then: se invoca el callback onNext recibido por props
    expect(onNext).toHaveBeenCalledTimes(1)
  })

  it('no debería invocar onNext al hacer click en el botón Next mientras está deshabilitado (sin selección)', async () => {
    // Given: sin ningún asiento seleccionado, botón Next deshabilitado
    setupPurchaseMock()
    ;(getEventSeats as Mock).mockResolvedValue(buildResponse())
    const onNext = vi.fn()
    await renderSelector(vi.fn(), onNext)

    // When: se intenta hacer click en Next
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    // Then: no se invoca onNext (no se puede avanzar sin asiento elegido)
    expect(onNext).not.toHaveBeenCalled()
  })
})
