/**
 * Sincronización URL <-> slice `bookings` (`filters`, `page`, `limit`) —
 * SpecBookings.md §1, §2, §3, §7 (date pickers); SpecState.md §5.2.
 *
 * La URL es la fuente de verdad (SpecBookings.md §1): al montar y en cada
 * cambio de query string (navegación, botón atrás/adelante, enlace
 * compartido) se parsean los params y se sincronizan al slice
 * (`BookingsProvider`, vía `parseBookingsFilters`/`parseBookingsPage`/
 * `parseBookingsLimit`). Toda interacción del usuario (escribir en el
 * buscador, elegir status, elegir fechas, cambiar de página) escribe
 * primero en la URL vía `setSearchParams` (forma funcional, para partir
 * siempre de los params más recientes) — el mismo efecto de
 * sincronización refleja ese cambio en el slice, evitando dos fuentes de
 * verdad.
 *
 * Reglas de negocio de esta capa (nunca en el componente de UI, ya
 * resueltas para este proyecto — ver ticket TF-8):
 * - Debounce de 300ms en `eventName` (SpecBookings.md §2).
 * - Cambiar cualquier filtro reinicia `page` a 1 (SpecBookings.md §7).
 * - Los date pickers (`dateFrom`/`dateTo`) solo disparan el filtro cuando
 *   AMBAS fechas están completas (o ambas vuelven a quedar vacías, para
 *   permitir limpiar el rango) — nunca con una sola fecha seleccionada
 *   (SpecBookings.md §7).
 */
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useBookings } from '../providers/BookingsProvider'
import type { BookingsFilters } from '../providers/BookingsProvider'
import {
  parseBookingsFilters,
  parseBookingsLimit,
  parseBookingsPage,
} from '../utils/bookingsQueryParams'
import type { BookingStatus } from '../../../api/endpoints/bookingsApi'

const EVENT_NAME_DEBOUNCE_MS = 300

interface UseBookingsFiltersResult {
  eventNameDraft: string
  dateFromDraft: string
  dateToDraft: string
  handleEventNameChange: (value: string) => void
  handleStatusChange: (value: BookingStatus | '') => void
  handleDateFromChange: (value: string) => void
  handleDateToChange: (value: string) => void
  handlePageChange: (page: number) => void
}

export function useBookingsFilters(): UseBookingsFiltersResult {
  const [searchParams, setSearchParams] = useSearchParams()
  const { limit, setFilters, setPage, setLimit } = useBookings()

  const [eventNameDraft, setEventNameDraft] = useState(
    () => parseBookingsFilters(searchParams).eventName,
  )
  const [dateFromDraft, setDateFromDraft] = useState(
    () => parseBookingsFilters(searchParams).dateFrom,
  )
  const [dateToDraft, setDateToDraft] = useState(
    () => parseBookingsFilters(searchParams).dateTo,
  )

  // URL -> slice (mount, navegación, botón atrás/adelante, enlace
  // compartido — SpecBookings.md §1). También resincroniza los drafts de
  // los inputs no controlados directamente por el slice (eventName,
  // dateFrom, dateTo) para que reflejen lo que trae la URL al llegar por
  // navegación externa.
  useEffect(() => {
    const parsedFilters = parseBookingsFilters(searchParams)
    const parsedPage = parseBookingsPage(searchParams)
    const parsedLimit = parseBookingsLimit(searchParams)

    setFilters(parsedFilters)
    setPage(parsedPage)
    setLimit(parsedLimit)
    setEventNameDraft(parsedFilters.eventName)
    setDateFromDraft(parsedFilters.dateFrom)
    setDateToDraft(parsedFilters.dateTo)
  }, [searchParams, setFilters, setPage, setLimit])

  /**
   * Escribe un cambio de filtro en la URL (fuente de verdad,
   * SpecBookings.md §1) y reinicia `page` a 1 (SpecBookings.md §7).
   */
  function commitFilters(patch: Partial<BookingsFilters>) {
    setSearchParams((previousParams) => {
      const nextParams = new URLSearchParams(previousParams)

      const nextEventName = patch.eventName ?? previousParams.get('eventName') ?? ''
      const nextStatus =
        patch.status ?? (previousParams.get('status') as BookingStatus | '') ?? ''
      const nextDateFrom = patch.dateFrom ?? previousParams.get('dateFrom') ?? ''
      const nextDateTo = patch.dateTo ?? previousParams.get('dateTo') ?? ''

      if (nextEventName) {
        nextParams.set('eventName', nextEventName)
      } else {
        nextParams.delete('eventName')
      }

      if (nextStatus) {
        nextParams.set('status', nextStatus)
      } else {
        nextParams.delete('status')
      }

      if (nextDateFrom) {
        nextParams.set('dateFrom', nextDateFrom)
      } else {
        nextParams.delete('dateFrom')
      }

      if (nextDateTo) {
        nextParams.set('dateTo', nextDateTo)
      } else {
        nextParams.delete('dateTo')
      }

      // Cambiar cualquier filtro reinicia `page` a 1 (SpecBookings.md §7).
      nextParams.set('page', '1')

      if (!nextParams.get('limit')) {
        nextParams.set('limit', String(limit))
      }

      return nextParams
    })
  }

  /** Debounce de 300ms sobre `eventName` (SpecBookings.md §2). */
  useEffect(() => {
    const currentEventName = searchParams.get('eventName') ?? ''
    if (eventNameDraft === currentEventName) {
      return
    }

    const timeoutId = setTimeout(() => {
      commitFilters({ eventName: eventNameDraft })
    }, EVENT_NAME_DEBOUNCE_MS)

    return () => clearTimeout(timeoutId)
  }, [eventNameDraft])

  function handleEventNameChange(value: string) {
    setEventNameDraft(value)
  }

  function handleStatusChange(value: BookingStatus | '') {
    commitFilters({ status: value })
  }

  /**
   * Los date pickers solo disparan el filtro cuando AMBAS fechas están
   * completas, o cuando ambas vuelven a quedar vacías (limpiar el rango) —
   * nunca con una sola fecha seleccionada (SpecBookings.md §7).
   */
  function commitDatesIfNotPartial(nextDateFrom: string, nextDateTo: string) {
    const isPartial = Boolean(nextDateFrom) !== Boolean(nextDateTo)
    if (isPartial) {
      return
    }
    commitFilters({ dateFrom: nextDateFrom, dateTo: nextDateTo })
  }

  function handleDateFromChange(value: string) {
    setDateFromDraft(value)
    commitDatesIfNotPartial(value, dateToDraft)
  }

  function handleDateToChange(value: string) {
    setDateToDraft(value)
    commitDatesIfNotPartial(dateFromDraft, value)
  }

  function handlePageChange(nextPage: number) {
    setSearchParams((previousParams) => {
      const nextParams = new URLSearchParams(previousParams)
      nextParams.set('page', String(nextPage))
      return nextParams
    })
  }

  return {
    eventNameDraft,
    dateFromDraft,
    dateToDraft,
    handleEventNameChange,
    handleStatusChange,
    handleDateFromChange,
    handleDateToChange,
    handlePageChange,
  }
}
