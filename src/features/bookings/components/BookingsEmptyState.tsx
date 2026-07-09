/**
 * Estado vacío de My Bookings (`data.length === 0`) — SpecBookings.md §4.1;
 * Context.md §5.5: ilustración + mensaje "Aún no tienes reservaciones" +
 * CTA "Buy your first ticket" que navega a `/buy`.
 */
import { useNavigate } from 'react-router-dom'

function BookingsEmptyState() {
  const navigate = useNavigate()

  /** CTA "Buy your first ticket" (Context.md §5.5) -> navega a `/buy` (Purchase Flow). */
  function handleBuyFirstTicket() {
    navigate('/buy')
  }

  return (
    <div className="bookings-empty-state">
      <div className="bookings-empty-icon" aria-hidden="true">
        🎫
      </div>
      <p className="bookings-empty-message">Aún no tienes reservaciones</p>
      <button
        type="button"
        className="bookings-empty-cta btn-primary"
        onClick={handleBuyFirstTicket}
        data-testid="bookings-empty-cta-button"
      >
        Buy your first ticket
      </button>
    </div>
  )
}

export default BookingsEmptyState
