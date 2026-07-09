/**
 * Layout Arena del Paso 3 (SpecSeatMap.md §1.1, §5): 4 anillos concéntricos
 * x 12 asientos = 48, renderizado con SVG (confirmado explícitamente en el
 * Spec para este layout, a diferencia de Halfmoon/Flat), escenario al
 * centro.
 *
 * `row` se interpreta como el número de anillo (1-4, de adentro hacia
 * afuera) y `col` como la posición del asiento dentro de ese anillo
 * (1-12) — el Spec no detalla coordenadas ni fórmulas de posicionamiento
 * exactas (SpecSeatMap.md §5), por lo que este mapeo y la fórmula
 * geométrica son una decisión de implementación de este componente, no
 * una regla de negocio.
 */
import { getSeatVisualStatus, getSeatZoneColor } from '../hooks/useSeatMap'
import type { EventSeat, EventZone } from '../../../api/endpoints/eventsApi'

const CENTER = 220
const BASE_RADIUS = 60
const RING_GAP = 38
const SEATS_PER_RING = 12
const SEAT_RADIUS = 11

interface ArenaSeatMapProps {
  seats: EventSeat[]
  selectedSeatId: string | null
  resolveZone: (zoneId: string) => EventZone | undefined
  onSeatClick: (seat: EventSeat) => void
  onSeatHover: (seat: EventSeat | null) => void
}

function ArenaSeatMap({
  seats,
  selectedSeatId,
  resolveZone,
  onSeatClick,
  onSeatHover,
}: ArenaSeatMapProps) {
  return (
    <svg
      className="seat-map-arena"
      viewBox={`0 0 ${CENTER * 2} ${CENTER * 2}`}
      role="img"
      aria-label="Mapa de asientos, disposición arena"
    >
      <text x={CENTER} y={CENTER} textAnchor="middle" dominantBaseline="middle" className="seat-map-stage-label">
        Escenario
      </text>

      {seats.map((seat) => {
        const ring = seat.row
        const positionInRing = seat.col
        const angle = ((positionInRing - 1) / SEATS_PER_RING) * 2 * Math.PI
        const radius = BASE_RADIUS + (ring - 1) * RING_GAP
        const x = CENTER + radius * Math.cos(angle)
        const y = CENTER + radius * Math.sin(angle)
        const visualStatus = getSeatVisualStatus(seat, selectedSeatId)
        const isOccupied = visualStatus === 'occupied'
        const zoneColor = getSeatZoneColor(visualStatus, resolveZone(seat.zone))

        return (
          <circle
            key={seat.seatId}
            cx={x}
            cy={y}
            r={SEAT_RADIUS}
            className={`seat-map-seat seat-map-seat-${visualStatus}`}
            style={zoneColor ? { fill: zoneColor } : undefined}
            role="button"
            tabIndex={isOccupied ? -1 : 0}
            aria-disabled={isOccupied}
            aria-pressed={visualStatus === 'selected'}
            aria-label={`Fila ${seat.row}, columna ${seat.col}`}
            onClick={() => onSeatClick(seat)}
            onMouseEnter={() => onSeatHover(seat)}
            onMouseLeave={() => onSeatHover(null)}
            data-testid={`seat-map-seat-${seat.seatId}`}
          />
        )
      })}
    </svg>
  )
}

export default ArenaSeatMap
