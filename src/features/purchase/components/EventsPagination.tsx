/**
 * Barra de paginación del grid de eventos — Previous / números de página /
 * Next (FIX-1), usando `page`/`totalPages` de `useEventSelector`.
 *
 * Componente de UI puro: cambiar de página delega en el `onPageChange`
 * recibido por props.
 */
interface EventsPaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
}

function EventsPagination({ page, totalPages, onPageChange }: EventsPaginationProps) {
  if (totalPages <= 1) {
    return null
  }

  const pageNumbers = Array.from({ length: totalPages }, (_, index) => index + 1)

  return (
    <nav className="events-pagination" aria-label="Paginación de eventos">
      <button
        type="button"
        className="events-pagination-button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        data-testid="events-pagination-prev-button"
      >
        Previous
      </button>

      {pageNumbers.map((pageNumber) => (
        <button
          key={pageNumber}
          type="button"
          className={
            pageNumber === page
              ? 'events-pagination-button events-pagination-button-active'
              : 'events-pagination-button'
          }
          aria-current={pageNumber === page ? 'page' : undefined}
          onClick={() => onPageChange(pageNumber)}
          data-testid={`events-pagination-page-${pageNumber}-button`}
        >
          {pageNumber}
        </button>
      ))}

      <button
        type="button"
        className="events-pagination-button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        data-testid="events-pagination-next-button"
      >
        Next
      </button>
    </nav>
  )
}

export default EventsPagination
