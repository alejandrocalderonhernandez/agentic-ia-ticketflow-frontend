/**
 * Layout Flat del Paso 3 (SpecSeatMap.md §1.3): 8 filas x 10 asientos = 80,
 * grid rectangular simple, escenario arriba.
 *
 * Igual que Halfmoon, la tecnología de renderizado no está confirmada
 * como SVG (SpecSeatMap.md §1, nota; §10, pendiente) — se usa un CSS
 * grid, la técnica más directa para una cuadrícula rectangular simple.
 */
import { getSeatVisualStatus, getSeatZoneColor } from '../hooks/useSeatMap'
import type { EventSeat, EventZone } from '../../../api/endpoints/eventsApi'

interface FlatSeatMapProps {
  seats: EventSeat[]
  selectedSeatId: string | null
  resolveZone: (zoneId: string) => EventZone | undefined
  onSeatClick: (seat: EventSeat) => void
  onSeatHover: (seat: EventSeat | null) => void
}

function FlatSeatMap({
  seats,
  selectedSeatId,
  resolveZone,
  onSeatClick,
  onSeatHover,
}: FlatSeatMapProps) {
  const sortedSeats = [...seats].sort((a, b) => a.row - b.row || a.col - b.col)

  return (
    <div className="seat-map-flat" role="img" aria-label="Mapa de asientos, disposición flat">
      <div className="seat-map-stage-label seat-map-stage-label-top">Escenario</div>

      <div className="seat-map-flat-grid">
        {sortedSeats.map((seat) => {
          const visualStatus = getSeatVisualStatus(seat, selectedSeatId)
          const isOccupied = visualStatus === 'occupied'
          const zoneColor = getSeatZoneColor(visualStatus, resolveZone(seat.zone))

          return (
            <button
              key={seat.seatId}
              type="button"
              className={`seat-map-seat seat-map-seat-${visualStatus}`}
              style={zoneColor ? { backgroundColor: zoneColor } : undefined}
              disabled={isOccupied}
              aria-pressed={visualStatus === 'selected'}
              aria-label={`Fila ${seat.row}, columna ${seat.col}`}
              onClick={() => onSeatClick(seat)}
              onMouseEnter={() => onSeatHover(seat)}
              onMouseLeave={() => onSeatHover(null)}
              data-testid={`seat-map-seat-${seat.seatId}`}
            />
          )
        })}
      </div>
    </div>
  )
}

export default FlatSeatMap
