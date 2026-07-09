/**
 * Paso 3 del Purchase Flow — Seleccionar Asiento (SpecSeatMap.md,
 * SpecState.md §4).
 *
 * Componente de UI puro: toda la regla de negocio (fetch de
 * `GET /events/:id/seats`, selección/deselección/reemplazo de asiento,
 * cruce `seat.zone` <-> `zones[].id`, mutación de `purchase.selectedSeat`)
 * vive en `useSeatMap`. Este componente solo decide qué layout renderizar
 * según `venueType` (SpecSeatMap.md §1), muestra la leyenda de zonas
 * (§3), el popover de asiento y el estado de habilitación del botón Next
 * (deshabilitado sin selección).
 *
 * Estado de UI puro que sí vive aquí (no es regla de negocio): qué
 * asiento está siendo "hovereado" para mostrar el popover. El popover se
 * muestra en hover sobre cualquier asiento no ocupado, y permanece
 * visible con la info del asiento ya seleccionado cuando no hay hover
 * activo — así el usuario siempre puede revisar los datos de su
 * selección actual (fila, columna, zona, precio — SpecSeatMap.md §3).
 */
import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { usePurchase } from '../providers/PurchaseProvider'
import { useSeatMap } from '../hooks/useSeatMap'
import ArenaSeatMap from './ArenaSeatMap'
import HalfmoonSeatMap from './HalfmoonSeatMap'
import FlatSeatMap from './FlatSeatMap'
import type { EventSeat } from '../../../api/endpoints/eventsApi'
import './SeatMapSelector.css'

interface SeatMapSelectorProps {
  onBack: () => void
  onNext: () => void
}

function SeatMapSelector({ onBack, onNext }: SeatMapSelectorProps) {
  const { selectedEvent } = usePurchase()
  const eventId = selectedEvent?.id ?? null

  const {
    venueType,
    zones,
    seats,
    selectedSeatId,
    isLoading,
    error,
    resolveZone,
    toggleSeat,
  } = useSeatMap(eventId)

  const [hoveredSeatId, setHoveredSeatId] = useState<string | null>(null)

  function handleSeatHover(seat: EventSeat | null) {
    setHoveredSeatId(seat?.seatId ?? null)
  }

  const popoverSeatId = hoveredSeatId ?? selectedSeatId
  const popoverSeat = popoverSeatId
    ? seats.find((seat) => seat.seatId === popoverSeatId) ?? null
    : null
  const popoverZone = popoverSeat ? resolveZone(popoverSeat.zone) : undefined

  const canGoNext = selectedSeatId !== null

  const layoutProps = {
    seats,
    selectedSeatId,
    resolveZone,
    onSeatClick: toggleSeat,
    onSeatHover: handleSeatHover,
  }

  return (
    <section className="seat-map-selector">
      <h2>Selecciona tu asiento</h2>

      {isLoading && (
        <p className="seat-map-status">Cargando mapa de asientos...</p>
      )}
      {error && (
        <p role="alert" className="seat-map-status seat-map-error">
          {error}
        </p>
      )}

      {!isLoading && !error && (
        <>
          <div className="seat-map-stage">
            {venueType === 'arena' && <ArenaSeatMap {...layoutProps} />}
            {venueType === 'halfmoon' && <HalfmoonSeatMap {...layoutProps} />}
            {venueType === 'flat' && <FlatSeatMap {...layoutProps} />}
          </div>

          <div className="seat-map-popover" aria-live="polite">
            {popoverSeat && (
              <div className="seat-map-popover-content" key={popoverSeat.seatId}>
                <p className="seat-map-popover-line">
                  Fila {popoverSeat.row} · Columna {popoverSeat.col}
                </p>
                <p className="seat-map-popover-line">
                  Zona: {popoverZone?.name ?? '—'}
                </p>
                <p className="seat-map-popover-line">
                  Precio: {popoverZone ? `${popoverZone.price}` : '—'}
                </p>
              </div>
            )}
          </div>

          <ul className="seat-map-legend">
            {zones.map((zone) => (
              <li key={zone.id} className="seat-map-legend-item">
                <span
                  className="seat-map-legend-dot"
                  style={{ backgroundColor: zone.color }}
                />
                <span className="seat-map-legend-name">{zone.name}</span>
                <span className="seat-map-legend-price">{zone.price}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="purchase-step-actions">
        <button
          type="button"
          className="purchase-back-button"
          onClick={onBack}
          data-testid="seat-map-back-button"
        >
          <ChevronLeft aria-hidden="true" />
          Back
        </button>
        <button
          type="button"
          className="purchase-next-button btn-primary"
          disabled={!canGoNext}
          onClick={onNext}
          data-testid="seat-map-next-button"
        >
          Next
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
    </section>
  )
}

export default SeatMapSelector
