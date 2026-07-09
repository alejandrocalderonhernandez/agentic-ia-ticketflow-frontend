/**
 * Barra de filtros de My Bookings — evento (texto, debounced), estado
 * (select) y rango de fechas (date pickers) — SpecBookings.md §1, §2, §7;
 * Context.md §5.5.
 *
 * Componente de UI puro: recibe los valores "draft" y los handlers ya
 * resueltos por `useBookingsFilters` — no contiene regla de negocio propia
 * (debounce, reinicio de página, condición de "ambas fechas completas").
 */
import { Search } from 'lucide-react'
import type { BookingStatus } from '../../../api/endpoints/bookingsApi'

interface BookingsFiltersBarProps {
  eventNameDraft: string
  status: BookingStatus | ''
  dateFromDraft: string
  dateToDraft: string
  onEventNameChange: (value: string) => void
  onStatusChange: (value: BookingStatus | '') => void
  onDateFromChange: (value: string) => void
  onDateToChange: (value: string) => void
}

function BookingsFiltersBar({
  eventNameDraft,
  status,
  dateFromDraft,
  dateToDraft,
  onEventNameChange,
  onStatusChange,
  onDateFromChange,
  onDateToChange,
}: BookingsFiltersBarProps) {
  return (
    <div className="bookings-filters">
      <div className="bookings-filter-search-wrapper">
        <Search className="bookings-filter-search-icon" aria-hidden="true" />
        <input
          type="text"
          className="bookings-filter-input bookings-filter-search-input"
          placeholder="Buscar por evento"
          value={eventNameDraft}
          onChange={(event) => onEventNameChange(event.target.value)}
          aria-label="Buscar por evento"
          data-testid="bookings-filters-event-name-input"
        />
      </div>

      <select
        className="bookings-filter-input"
        value={status}
        onChange={(event) =>
          onStatusChange(event.target.value as BookingStatus | '')
        }
        aria-label="Filtrar por estado"
        data-testid="bookings-filters-status-select"
      >
        <option value="">Todos los estados</option>
        <option value="confirmed">Confirmed</option>
        <option value="pending">Pending</option>
        <option value="cancelled">Cancelled</option>
      </select>

      <label className="bookings-filter-date-label">
        Desde
        <input
          type="date"
          className="bookings-filter-input"
          value={dateFromDraft}
          onChange={(event) => onDateFromChange(event.target.value)}
          aria-label="Fecha desde"
          data-testid="bookings-filters-date-from-input"
        />
      </label>

      <label className="bookings-filter-date-label">
        Hasta
        <input
          type="date"
          className="bookings-filter-input"
          value={dateToDraft}
          onChange={(event) => onDateToChange(event.target.value)}
          aria-label="Fecha hasta"
          data-testid="bookings-filters-date-to-input"
        />
      </label>
    </div>
  )
}

export default BookingsFiltersBar
