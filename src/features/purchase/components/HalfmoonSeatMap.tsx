/**
 * Layout Halfmoon del Paso 3 (SpecSeatMap.md §1.2): 6 filas x 10 asientos
 * = 60, indentación progresiva estilo teatro, escenario arriba centrado.
 *
 * El Spec confirma SVG únicamente para Arena — para Halfmoon la tecnología
 * de renderizado queda como detalle libre de implementación
 * (SpecSeatMap.md §1, nota; §10, pendiente). Se elige aquí una cuadrícula
 * de filas con CSS flexbox, donde cada fila se indenta progresivamente
 * (`margin-left` creciente por fila) para lograr el efecto de abanico.
 */
import { getSeatVisualStatus, getSeatZoneColor } from '../hooks/useSeatMap'
import type { EventSeat, EventZone } from '../../../api/endpoints/eventsApi'

const INDENT_PER_ROW_PX = 16

interface HalfmoonSeatMapProps {
  seats: EventSeat[]
  selectedSeatId: string | null
  resolveZone: (zoneId: string) => EventZone | undefined
  onSeatClick: (seat: EventSeat) => void
  onSeatHover: (seat: EventSeat | null) => void
}

function groupByRow(seats: EventSeat[]): Map<number, EventSeat[]> {
  const rows = new Map<number, EventSeat[]>()
  for (const seat of seats) {
    const rowSeats = rows.get(seat.row) ?? []
    rowSeats.push(seat)
    rows.set(seat.row, rowSeats)
  }
  for (const rowSeats of rows.values()) {
    rowSeats.sort((a, b) => a.col - b.col)
  }
  return rows
}

function HalfmoonSeatMap({
  seats,
  selectedSeatId,
  resolveZone,
  onSeatClick,
  onSeatHover,
}: HalfmoonSeatMapProps) {
  const rows = Array.from(groupByRow(seats).entries()).sort(
    ([rowA], [rowB]) => rowA - rowB,
  )

  return (
    <div className="seat-map-halfmoon" role="img" aria-label="Mapa de asientos, disposición halfmoon">
      <div className="seat-map-stage-label seat-map-stage-label-top">Escenario</div>

      {rows.map(([rowNumber, rowSeats]) => (
        <div
          key={rowNumber}
          className="seat-map-halfmoon-row"
          style={{ marginLeft: `${(rowNumber - 1) * INDENT_PER_ROW_PX}px` }}
        >
          {rowSeats.map((seat) => {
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
      ))}
    </div>
  )
}

export default HalfmoonSeatMap
