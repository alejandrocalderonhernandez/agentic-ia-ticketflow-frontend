/**
 * Hook de data-fetching del Paso 1 (SpecPurchase.md §1, §4, §5; FIX-1).
 *
 * Llama a `GET /events/paginated` (`getEventsPaginated()`,
 * `src/api/endpoints/eventsApi.ts`) con `limit` fijo en 6 (FIX-1) y `page`
 * como estado local. `EventSelector` (el componente que consume este hook)
 * se mantiene siempre montado durante la vida del stepper —ver
 * `PurchaseStepper.tsx`— por lo que volver del Paso 2 al Paso 1 sin haber
 * cambiado de página reutiliza en memoria la respuesta ya obtenida, sin
 * repetir la llamada (SpecPurchase.md §5), sin necesidad de una capa de
 * caché dedicada.
 */
import { useEffect, useState } from 'react'
import { getEventsPaginated } from '../../../api/endpoints/eventsApi'
import type { Event } from '../../../api/endpoints/eventsApi'

const FETCH_ERROR_MESSAGE = 'No se pudieron cargar los eventos. Intenta nuevamente.'

const EVENTS_PAGE_LIMIT = 6

interface UseEventSelectorResult {
  events: Event[]
  isLoading: boolean
  error: string | null
  page: number
  totalPages: number
  setPage: (page: number) => void
}

export function useEventSelector(): UseEventSelectorResult {
  const [events, setEvents] = useState<Event[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)

  useEffect(() => {
    let isCancelled = false

    async function fetchEvents() {
      setIsLoading(true)
      setError(null)

      try {
        const response = await getEventsPaginated({ page, limit: EVENTS_PAGE_LIMIT })
        if (!isCancelled) {
          setEvents(response.data)
          setTotalPages(response.pagination.totalPages)
        }
      } catch {
        if (!isCancelled) {
          setError(FETCH_ERROR_MESSAGE)
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false)
        }
      }
    }

    fetchEvents()

    return () => {
      isCancelled = true
    }
  }, [page])

  return { events, isLoading, error, page, totalPages, setPage }
}
