/**
 * Parseo puro de los query params de My Bookings (`eventName`, `status`,
 * `dateFrom`, `dateTo`, `page`, `limit`) a partir de un `URLSearchParams`
 * (SpecBookings.md §1, §3).
 *
 * Sin dependencia de React Router: se reutiliza tanto en la
 * inicialización perezosa del slice `bookings`
 * (`BookingsProvider.tsx`, a partir de `window.location.search`) como en
 * la sincronización reactiva de `useBookingsFilters.ts` (a partir de
 * `useSearchParams`) — una única fuente de la lógica de parseo, sin
 * duplicarla entre ambos.
 *
 * Un valor inválido en un campo puntual (ej. un `status` fuera del enum, o
 * una fecha con formato distinto de `YYYY-MM-DD`) se descarta solo para
 * ese campo — un query param corrupto (enlace compartido editado a mano)
 * no invalida el resto de filtros válidos.
 */
import {
  bookingDateSchema,
  bookingsLimitParamSchema,
  bookingsPageParamSchema,
  bookingStatusSchema,
} from '../../../schemas/booking.schema'
import type { BookingStatus } from '../../../api/endpoints/bookingsApi'
import type { BookingsFilters } from '../providers/BookingsProvider'

export function parseBookingsFilters(searchParams: URLSearchParams): BookingsFilters {
  const rawEventName = searchParams.get('eventName') ?? ''
  const rawStatus = searchParams.get('status')
  const rawDateFrom = searchParams.get('dateFrom')
  const rawDateTo = searchParams.get('dateTo')

  const status: BookingStatus | '' =
    rawStatus && bookingStatusSchema.safeParse(rawStatus).success
      ? (rawStatus as BookingStatus)
      : ''

  const dateFrom =
    rawDateFrom && bookingDateSchema.safeParse(rawDateFrom).success ? rawDateFrom : ''

  const dateTo =
    rawDateTo && bookingDateSchema.safeParse(rawDateTo).success ? rawDateTo : ''

  return { eventName: rawEventName, status, dateFrom, dateTo }
}

export function parseBookingsPage(searchParams: URLSearchParams): number {
  return bookingsPageParamSchema.parse(searchParams.get('page'))
}

export function parseBookingsLimit(searchParams: URLSearchParams): number {
  return bookingsLimitParamSchema.parse(searchParams.get('limit'))
}
