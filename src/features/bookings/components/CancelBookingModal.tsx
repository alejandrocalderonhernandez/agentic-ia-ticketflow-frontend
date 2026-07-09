/**
 * Modal de confirmación de cancelación (Context.md §5.5, SpecBookings.md
 * §5.2) — texto literal: "¿Seguro que quieres cancelar esta
 * reservación?".
 *
 * Componente de UI puro: solo se muestra cuando hay un `booking`
 * pendiente de confirmar (estado de "qué booking se está por cancelar"
 * vive en el componente padre, `BookingsList.tsx` — UI state, no regla de
 * negocio). La llamada a `PATCH /bookings/:id/cancel` vive en
 * `useCancelBooking`.
 */
import { XCircle, Undo2 } from 'lucide-react'
import type { Booking } from '../../../api/endpoints/bookingsApi'
import './CancelBookingModal.css'

interface CancelBookingModalProps {
  booking: Booking | null
  onConfirm: () => void
  onDismiss: () => void
}

function CancelBookingModal({ booking, onConfirm, onDismiss }: CancelBookingModalProps) {
  if (!booking) {
    return null
  }

  return (
    <div
      className="cancel-booking-modal-overlay"
      role="presentation"
      onClick={onDismiss}
      data-testid="cancel-booking-modal-overlay"
    >
      <div
        className="cancel-booking-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Confirmar cancelación de reservación"
        onClick={(event) => event.stopPropagation()}
        data-testid="cancel-booking-modal"
      >
        <p className="cancel-booking-modal-text">
          ¿Seguro que quieres cancelar esta reservación?
        </p>
        <div className="cancel-booking-modal-actions">
          <button
            type="button"
            className="bookings-modal-secondary-button"
            onClick={onDismiss}
            data-testid="cancel-booking-modal-dismiss-button"
          >
            <Undo2 aria-hidden="true" />
            No, volver
          </button>
          <button
            type="button"
            className="bookings-cancel-button btn-danger"
            onClick={onConfirm}
            data-testid="cancel-booking-modal-confirm-button"
          >
            <XCircle aria-hidden="true" />
            Sí, cancelar
          </button>
        </div>
      </div>
    </div>
  )
}

export default CancelBookingModal
