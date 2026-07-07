/**
 * Endpoints de eventos: /events, /events/:id/seats.
 *
 * Contrato exacto según SpecHttp.md §5.5 y §5.6.
 */
import { httpClient } from '../httpClient'

export interface Event {
  id: string
  venueId: string
  name: string
  date: string
  time: string
  location: string
  imageUrl: string
  basePrice: number
  currency: string
}

export interface GetEventsResponse {
  data: Event[]
}

export interface GetEventsPaginatedParams {
  page?: number
  limit?: number
}

export interface EventsPagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface GetEventsPaginatedResponse {
  data: Event[]
  pagination: EventsPagination
}

export type VenueType = 'arena' | 'halfmoon' | 'flat'
export type SeatStatus = 'available' | 'occupied'

export interface EventZone {
  id: string
  name: string
  color: string
  price: number
}

export interface EventSeat {
  seatId: string
  row: number
  col: number
  /** ID de zona (ej. "zon-001"), no el nombre — se resuelve contra zones[].id. */
  zone: string
  status: SeatStatus
}

export interface EventSeatsResponse {
  eventId: string
  venueType: VenueType
  zones: EventZone[]
  seats: EventSeat[]
}

/**
 * `GET /events` — Protegido. Sin query params: siempre devuelve la lista
 * completa, ordenada por `date` ASC.
 */
export async function getEvents(): Promise<GetEventsResponse> {
  const response = await httpClient.get<GetEventsResponse>('/events')
  return response.data
}

/**
 * `GET /events/paginated` — Protegido. Usado por el Paso 1 del Purchase
 * Flow (FIX-1) para paginar el grid de eventos, 6 por página.
 */
export async function getEventsPaginated(
  params?: GetEventsPaginatedParams,
): Promise<GetEventsPaginatedResponse> {
  const response = await httpClient.get<GetEventsPaginatedResponse>(
    '/events/paginated',
    { params },
  )
  return response.data
}

/**
 * `GET /events/:id/seats` — Protegido.
 */
export async function getEventSeats(eventId: string): Promise<EventSeatsResponse> {
  const response = await httpClient.get<EventSeatsResponse>(
    `/events/${eventId}/seats`,
  )
  return response.data
}
