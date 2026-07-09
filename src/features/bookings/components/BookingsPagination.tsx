/**
 * Barra de paginación inferior — Previous / números de página / Next
 * (SpecBookings.md §3; Context.md §5.5), usando `total`/`totalPages` del
 * slice `bookings` (SpecState.md §5.4, extensión autorizada del slice).
 *
 * Componente de UI puro: cambiar de página delega en
 * `useBookingsFilters().handlePageChange`, que actualiza la URL (fuente de
 * verdad) y, por sincronización, el slice.
 */
interface BookingsPaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
}

function BookingsPagination({
  page,
  totalPages,
  onPageChange,
}: BookingsPaginationProps) {
  if (totalPages <= 1) {
    return null
  }

  const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1)

  return (
    <nav className="bookings-pagination" aria-label="Paginación de reservaciones">
      <button
        type="button"
        className="bookings-pagination-button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        data-testid="bookings-pagination-prev-button"
      >
        Previous
      </button>

      {pageNumbers.map((pageNumber) => (
        <button
          key={pageNumber}
          type="button"
          className={
            pageNumber === page
              ? 'bookings-pagination-button bookings-pagination-button-active'
              : 'bookings-pagination-button'
          }
          aria-current={pageNumber === page ? 'page' : undefined}
          onClick={() => onPageChange(pageNumber)}
          data-testid={`bookings-pagination-page-${pageNumber}-button`}
        >
          {pageNumber}
        </button>
      ))}

      <button
        type="button"
        className="bookings-pagination-button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        data-testid="bookings-pagination-next-button"
      >
        Next
      </button>
    </nav>
  )
}

export default BookingsPagination
