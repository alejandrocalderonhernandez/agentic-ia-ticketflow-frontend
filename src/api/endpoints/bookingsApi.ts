/**
 * Endpoints de reservaciones: /bookings, /bookings/:id/cancel.
 *
 * Contrato exacto según SpecHttp.md §5.8, §5.9 y §5.10.
 */
import { httpClient } from '../httpClient'
import type { PaymentMethod } from './paymentApi'

export type BookingStatus = 'confirmed' | 'pending' | 'cancelled'

export interface CreateBookingPayment {
  method: PaymentMethod
  transactionId: string
}

export interface CreateBookingRequest {
  eventId: string
  seatId: string
  contactEmail: string
  contactPhone: string
  payment: CreateBookingPayment
  /** Opcional — default `0` si se omite (según el Postman collection). */
  total?: number
}

export interface Booking {
  id: string
  status: BookingStatus
  total: number
  currency: string
  contactEmail: string
  paymentMethod: PaymentMethod
  transactionId: string
  /** Formato SQLite datetime (`YYYY-MM-DD HH:MM:SS`), no ISO 8601. */
  createdAt: string
  /** Formato SQLite datetime (`YYYY-MM-DD HH:MM:SS`) o `null`. */
  cancelledAt: string | null
  eventId: string
  eventName: string
  eventDate: string
  eventTime: string
  location: string
  seatId: string
  row: number
  col: number
  /** Nombre de zona (ej. "VIP"), a diferencia del ID en /events/:id/seats. */
  zone: string
}

export interface GetBookingsParams {
  page?: number
  limit?: number
  status?: BookingStatus
  eventName?: string
  /** Formato `YYYY-MM-DD`, inclusive. */
  dateFrom?: string
  /** Formato `YYYY-MM-DD`, inclusive. */
  dateTo?: string
}

export interface BookingsPagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface GetBookingsResponse {
  data: Booking[]
  pagination: BookingsPagination
}

export interface CancelBookingResponse {
  id: string
  status: BookingStatus
  /** ISO 8601 (`new Date().toISOString()`), no el formato SQLite de GET /bookings. */
  cancelledAt: string
}

/**
 * `POST /bookings` — Protegido.
 */
export async function createBooking(
  payload: CreateBookingRequest,
): Promise<Booking> {
  const response = await httpClient.post<Booking>('/bookings', payload)
  return response.data
}

/**
 * `GET /bookings` — Protegido. Solo devuelve bookings del usuario
 * autenticado. Todos los query params son opcionales.
 */
export async function getBookings(
  params?: GetBookingsParams,
): Promise<GetBookingsResponse> {
  const response = await httpClient.get<GetBookingsResponse>('/bookings', {
    params,
  })
  return response.data
}

/**
 * `PATCH /bookings/:id/cancel` — Protegido. Sin request body.
 * No es idempotente: cancelar dos veces devuelve `409` (INVALID_TRANSITION).
 */
export async function cancelBooking(id: string): Promise<CancelBookingResponse> {
  const response = await httpClient.patch<CancelBookingResponse>(
    `/bookings/${id}/cancel`,
  )
  return response.data
}
