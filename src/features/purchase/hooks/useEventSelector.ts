/**
 * Hook de data-fetching del Paso 1 (SpecPurchase.md §1, §4, §5).
 *
 * Llama a `GET /events` (`getEvents()`, `src/api/endpoints/eventsApi.ts`)
 * al montar. `EventSelector` (el componente que consume este hook) se
 * mantiene siempre montado durante la vida del stepper —ver
 * `PurchaseStepper.tsx`— por lo que este `useEffect` con dependencias
 * vacías solo se ejecuta una vez por sesión de Purchase Flow: volver del
 * Paso 2 al Paso 1 reutiliza en memoria la respuesta ya obtenida, sin
 * repetir la llamada (SpecPurchase.md §5), sin necesidad de una capa de
 * caché dedicada.
 */
import { useEffect, useState } from 'react'
import { getEvents } from '../../../api/endpoints/eventsApi'
import type { Event } from '../../../api/endpoints/eventsApi'

const FETCH_ERROR_MESSAGE = 'No se pudieron cargar los eventos. Intenta nuevamente.'

interface UseEventSelectorResult {
  events: Event[]
  isLoading: boolean
  error: string | null
}

export function useEventSelector(): UseEventSelectorResult {
  const [events, setEvents] = useState<Event[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let isCancelled = false

    async function fetchEvents() {
      try {
        const response = await getEvents()
        if (!isCancelled) {
          setEvents(response.data)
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
  }, [])

  return { events, isLoading, error }
}
