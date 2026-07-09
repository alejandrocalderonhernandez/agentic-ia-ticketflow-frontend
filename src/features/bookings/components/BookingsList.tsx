/**
 * Contenido principal de My Bookings (TF-8) — SpecBookings.md; Context.md
 * §5.5. Orquesta el slice `bookings` y los hooks de negocio
 * (`useBookingsFilters`, `useBookingsList`, `useCancelBooking`) para
 * componer: barra de filtros, tabla (o estado vacío/carga/error), barra de
 * paginación y modal de confirmación de cancelación.
 *
 * El único estado que vive directamente en este componente es "qué
 * booking está pendiente de confirmar en el modal" — estado puramente de
 * UI (qué modal está abierto), no una regla de negocio.
 */
import { useState } from 'react'
import { useBookings } from '../providers/BookingsProvider'
import { useBookingsFilters } from '../hooks/useBookingsFilters'
import { useBookingsList } from '../hooks/useBookingsList'
import { useCancelBooking } from '../hooks/useCancelBooking'
import BookingsFiltersBar from './BookingsFiltersBar'
import BookingsTable from './BookingsTable'
import BookingsEmptyState from './BookingsEmptyState'
import BookingsPagination from './BookingsPagination'
import CancelBookingModal from './CancelBookingModal'
import type { Booking } from '../../../api/endpoints/bookingsApi'
import './BookingsList.css'

function BookingsList() {
  const { filters, page, totalPages, items } = useBookings()
  const {
    eventNameDraft,
    dateFromDraft,
    dateToDraft,
    handleEventNameChange,
    handleStatusChange,
    handleDateFromChange,
    handleDateToChange,
    handlePageChange,
  } = useBookingsFilters()
  const { isLoading, error, refetch } = useBookingsList()
  const { cancellingId, errorMessage, confirmCancel, clearError } = useCancelBooking({
    refetch,
  })

  const [bookingPendingCancel, setBookingPendingCancel] = useState<Booking | null>(
    null,
  )

  /** Click en "Cancelar" (Context.md §5.5): abre el modal de confirmación. */
  function openCancelModal(booking: Booking) {
    setBookingPendingCancel(booking)
  }

  function closeCancelModal() {
    setBookingPendingCancel(null)
  }

  /** Confirmación del modal (SpecBookings.md §5.2): dispara la cancelación y cierra el modal. */
  async function handleConfirmCancel() {
    if (!bookingPendingCancel) {
      return
    }
    await confirmCancel(bookingPendingCancel)
    setBookingPendingCancel(null)
  }

  const isEmpty = !isLoading && !error && items.length === 0

  return (
    <section className="bookings-list">
      <h1 className="bookings-list-heading">My bookings</h1>

      <BookingsFiltersBar
        eventNameDraft={eventNameDraft}
        status={filters.status}
        dateFromDraft={dateFromDraft}
        dateToDraft={dateToDraft}
        onEventNameChange={handleEventNameChange}
        onStatusChange={handleStatusChange}
        onDateFromChange={handleDateFromChange}
        onDateToChange={handleDateToChange}
      />

      {errorMessage && (
        <div role="alert" className="bookings-error-banner">
          <span>{errorMessage}</span>
          <button
            type="button"
            className="bookings-error-banner-dismiss"
            aria-label="Cerrar mensaje de error"
            onClick={clearError}
            data-testid="bookings-error-banner-dismiss-button"
          >
            ×
          </button>
        </div>
      )}

      {isLoading && (
        <p className="bookings-list-status">Cargando tus reservaciones...</p>
      )}

      {error && (
        <p role="alert" className="bookings-list-status bookings-list-error">
          {error}
        </p>
      )}

      {!isLoading && !error && isEmpty && <BookingsEmptyState />}

      {!isLoading && !error && !isEmpty && (
        <>
          <BookingsTable
            items={items}
            cancellingId={cancellingId}
            onCancelClick={openCancelModal}
          />
          <BookingsPagination
            page={page}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        </>
      )}

      <CancelBookingModal
        booking={bookingPendingCancel}
        onConfirm={handleConfirmCancel}
        onDismiss={closeCancelModal}
      />
    </section>
  )
}

export default BookingsList
