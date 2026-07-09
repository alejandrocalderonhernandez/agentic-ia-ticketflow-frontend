/**
 * Tabla de reservaciones (TF-8, criterio de aceptación 1): evento, fecha,
 * asiento, total y estado — Context.md §5.5.
 *
 * El botón "Cancelar" solo se renderiza si `status` es `confirmed` o
 * `pending` (Booking State Machine, Context.md §6.3; SpecBookings.md §4.2)
 * — componente de UI puro, la mutación de cancelación vive en
 * `useCancelBooking`.
 */
import { XCircle } from 'lucide-react'
import type { Booking, BookingStatus } from '../../../api/endpoints/bookingsApi'

interface BookingsTableProps {
  items: Booking[]
  /** `id` del booking cuya cancelación está en curso (deshabilita su botón). */
  cancellingId: string | null
  onCancelClick: (booking: Booking) => void
}

/** Estados desde los que se puede cancelar (Context.md §6.3, SpecBookings.md §4.2). */
const CANCELLABLE_STATUSES: BookingStatus[] = ['confirmed', 'pending']

function BookingsTable({ items, cancellingId, onCancelClick }: BookingsTableProps) {
  return (
    <table className="bookings-table" data-testid="bookings-table">
      <thead>
        <tr>
          <th>Evento</th>
          <th>Fecha</th>
          <th>Asiento</th>
          <th>Total</th>
          <th>Estado</th>
          <th aria-label="Acciones" />
        </tr>
      </thead>
      <tbody>
        {items.map((booking) => {
          const canCancel = CANCELLABLE_STATUSES.includes(booking.status)
          const isCancelling = cancellingId === booking.id

          return (
            <tr key={booking.id} data-testid={`bookings-row-${booking.id}`}>
              <td>{booking.eventName}</td>
              <td>
                {booking.eventDate} · {booking.eventTime}
              </td>
              <td>
                Fila {booking.row} · Columna {booking.col} · {booking.zone}
              </td>
              <td>
                {booking.currency} {booking.total.toFixed(2)}
              </td>
              <td>
                <span
                  className={`bookings-status-badge bookings-status-${booking.status}`}
                >
                  {booking.status}
                </span>
              </td>
              <td>
                {canCancel && (
                  <button
                    type="button"
                    className="bookings-cancel-button btn-danger"
                    disabled={isCancelling}
                    onClick={() => onCancelClick(booking)}
                    data-testid={`bookings-cancel-${booking.id}-button`}
                  >
                    <XCircle aria-hidden="true" />
                    {isCancelling ? 'Cancelando...' : 'Cancelar'}
                  </button>
                )}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export default BookingsTable
