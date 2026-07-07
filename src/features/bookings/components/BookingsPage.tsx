/**
 * Pantalla de My Bookings (/bookings).
 *
 * Placeholder creado en TF-1 (configuración base), implementado en TF-8
 * (SpecBookings.md; SpecState.md §5; Context.md §5.5): tabla de
 * reservaciones, filtros (evento/estado/rango de fechas) sincronizados con
 * la URL, paginación y cancelación con optimistic update + revalidación.
 *
 * `BookingsProvider` se monta aquí, feature-scoped a esta pantalla (mismo
 * criterio que `PurchaseProvider` en `PurchasePage.tsx`) — no en
 * `src/app/App.tsx`, ya que solo lo consume My Bookings.
 */
import { BookingsProvider } from '../providers/BookingsProvider'
import BookingsList from './BookingsList'

function BookingsPage() {
  return (
    <BookingsProvider>
      <BookingsList />
    </BookingsProvider>
  )
}

export default BookingsPage
