import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import FlatSeatMap from './FlatSeatMap'
import type { EventSeat, EventZone } from '../../../api/endpoints/eventsApi'

/**
 * FlatSeatMap es un layout de UI puro (SpecSeatMap.md §1.3): recibe
 * seats/selectedSeatId/resolveZone ya resueltos y solo renderiza un grid
 * rectangular. Se prueba con props directas, sin pasar por useSeatMap (ya
 * cubierto en su propio test).
 */
const mockZones: EventZone[] = [
  { id: 'zon-001', name: 'VIP', color: '#e94560', price: 150 },
  { id: 'zon-002', name: 'General', color: '#2ecc71', price: 80 },
]

const mockSeats: EventSeat[] = [
  { seatId: 'sea-002', row: 1, col: 2, zone: 'zon-001', status: 'occupied' },
  { seatId: 'sea-001', row: 1, col: 1, zone: 'zon-001', status: 'available' },
  { seatId: 'sea-003', row: 2, col: 1, zone: 'zon-002', status: 'available' },
]

function resolveZone(zoneId: string): EventZone | undefined {
  return mockZones.find((zone) => zone.id === zoneId)
}

function renderMap(overrides: Partial<Parameters<typeof FlatSeatMap>[0]> = {}) {
  const onSeatClick = vi.fn()
  const onSeatHover = vi.fn()
  const utils = render(
    <FlatSeatMap
      seats={mockSeats}
      selectedSeatId={null}
      resolveZone={resolveZone}
      onSeatClick={onSeatClick}
      onSeatHover={onSeatHover}
      {...overrides}
    />,
  )
  return { onSeatClick, onSeatHover, ...utils }
}

describe('FlatSeatMap', () => {
  it('debería renderizar un asiento clickable por cada seat, ordenado por fila/columna, con su aria-label', () => {
    // Given/When: se renderiza el layout flat con los asientos de ejemplo (fuera de orden)
    const { container } = renderMap()

    // Then: cada asiento tiene su propio botón accesible, ordenado por row/col
    const seatButtons = container.querySelectorAll('.seat-map-seat')
    expect(seatButtons).toHaveLength(3)
    expect(seatButtons[0]).toHaveAttribute('aria-label', 'Fila 1, columna 1')
    expect(seatButtons[1]).toHaveAttribute('aria-label', 'Fila 1, columna 2')
    expect(seatButtons[2]).toHaveAttribute('aria-label', 'Fila 2, columna 1')
  })

  it('debería aplicar la clase seat-map-seat-available y el color de zona (backgroundColor) a un asiento available', () => {
    // Given/When: se renderiza sin ninguna selección
    renderMap({ selectedSeatId: null })

    // Then: el asiento available usa el color de su zona (VIP)
    const seat = screen.getByRole('button', { name: 'Fila 1, columna 1' })
    expect(seat).toHaveClass('seat-map-seat-available')
    expect(seat).toHaveStyle({ backgroundColor: '#e94560' })
  })

  it('debería deshabilitar un asiento occupied, sin color de zona, y no disparar onSeatClick al hacer click', () => {
    // Given: el layout renderizado con un asiento occupied
    const { onSeatClick } = renderMap()
    const seat = screen.getByRole('button', { name: 'Fila 1, columna 2' })

    // Then: el asiento occupied está disabled y sin estilo de color de zona
    expect(seat).toHaveClass('seat-map-seat-occupied')
    expect(seat).toBeDisabled()
    expect(seat.getAttribute('style')).toBeNull()

    // When: se intenta hacer click sobre el asiento disabled
    fireEvent.click(seat)

    // Then: el navegador/jsdom no dispara click sobre un <button disabled>
    expect(onSeatClick).not.toHaveBeenCalled()
  })

  it('debería aplicar la clase seat-map-seat-selected y sin color de zona al asiento ya seleccionado', () => {
    // Given/When: se renderiza con sea-001 como selectedSeatId
    renderMap({ selectedSeatId: 'sea-001' })

    // Then: el asiento seleccionado no usa el color de zona (prioridad del estado)
    const seat = screen.getByRole('button', { name: 'Fila 1, columna 1' })
    expect(seat).toHaveClass('seat-map-seat-selected')
    expect(seat).toHaveAttribute('aria-pressed', 'true')
    expect(seat.getAttribute('style')).toBeNull()
  })

  it('debería invocar onSeatClick al hacer click en un asiento available', () => {
    // Given: el layout renderizado
    const { onSeatClick } = renderMap()

    // When: se hace click en un asiento available
    fireEvent.click(screen.getByRole('button', { name: 'Fila 1, columna 1' }))

    // Then: se invoca onSeatClick con el seat correspondiente
    expect(onSeatClick).toHaveBeenCalledWith(
      expect.objectContaining({ seatId: 'sea-001' }),
    )
  })

  it('debería invocar onSeatHover con el seat en mouseEnter y con null en mouseLeave', () => {
    // Given: el layout renderizado
    const { onSeatHover } = renderMap()
    const seat = screen.getByRole('button', { name: 'Fila 1, columna 1' })

    // When: se hace hover y luego se retira el mouse
    fireEvent.mouseEnter(seat)
    fireEvent.mouseLeave(seat)

    // Then: se invoca onSeatHover con el seat y luego con null
    expect(onSeatHover).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ seatId: 'sea-001' }),
    )
    expect(onSeatHover).toHaveBeenNthCalledWith(2, null)
  })
})
