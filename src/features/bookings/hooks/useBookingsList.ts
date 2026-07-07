/**
 * Fetch de `GET /bookings`, reactivo a `filters`/`page`/`limit` del slice
 * `bookings` (SpecBookings.md §1, §3; SpecState.md §5.2) — mismo patrón de
 * `useEventSelector.ts`/`useSeatMap.ts` (useEffect + estado local +
 * cleanup para descartar respuestas obsoletas).
 *
 * Al recibir la respuesta, reemplaza por completo `items` y
 * `total`/`totalPages` en el slice (SpecState.md §5.2: "items se reemplaza
 * con response.data.data").
 *
 * También expone `refetch`, invocado por `useCancelBooking.ts` para la
 * revalidación tras `409 INVALID_TRANSITION`/`404 BOOKING_NOT_FOUND`
 * (SpecBookings.md §5): vuelve a ejecutar `GET /bookings` con los mismos
 * `filters`/`page`/`limit` vigentes del slice.
 *
 * Errores globales de esta llamada (`401`, `403`, `500`) ya están
 * cubiertos por el response interceptor (SpecHttp.md §3.2) — no se
 * redefinen aquí.
 */
import { useEffect, useState } from 'react'
import { getBookings } from '../../../api/endpoints/bookingsApi'
import { useBookings } from '../providers/BookingsProvider'

const FETCH_ERROR_MESSAGE =
  'No se pudieron cargar tus reservaciones. Intenta nuevamente.'

interface UseBookingsListResult {
  isLoading: boolean
  error: string | null
  /** Revalidación (SpecBookings.md §5) — mismos filters/page/limit vigentes. */
  refetch: () => Promise<void>
}

export function useBookingsList(): UseBookingsListResult {
  const { filters, page, limit, setItems, setPagination } = useBookings()
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function fetchBookings(isCancelledRef?: { current: boolean }) {
    setIsLoading(true)
    setError(null)

    try {
      const response = await getBookings({
        page,
        limit,
        eventName: filters.eventName || undefined,
        status: filters.status || undefined,
        dateFrom: filters.dateFrom || undefined,
        dateTo: filters.dateTo || undefined,
      })

      if (!isCancelledRef || !isCancelledRef.current) {
        setItems(response.data)
        setPagination({
          total: response.pagination.total,
          totalPages: response.pagination.totalPages,
        })
      }
    } catch {
      if (!isCancelledRef || !isCancelledRef.current) {
        setError(FETCH_ERROR_MESSAGE)
      }
    } finally {
      if (!isCancelledRef || !isCancelledRef.current) {
        setIsLoading(false)
      }
    }
  }

  useEffect(() => {
    const isCancelledRef = { current: false }

    fetchBookings(isCancelledRef)

    return () => {
      isCancelledRef.current = true
    }
    // Se dispara al montar (SpecBookings.md §4.1) y en cada cambio de
    // filters/page/limit (SpecBookings.md §1, §3).
  }, [filters.eventName, filters.status, filters.dateFrom, filters.dateTo, page, limit])

  async function refetch() {
    await fetchBookings()
  }

  return { isLoading, error, refetch }
}
