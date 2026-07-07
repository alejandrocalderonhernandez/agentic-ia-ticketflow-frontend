/**
 * Cancelación de una reservación — `PATCH /bookings/:id/cancel`
 * (SpecBookings.md §5; SpecState.md §5.1, §5.3; Booking State Machine,
 * Context.md §6.3).
 *
 * Éxito (200): actualiza únicamente ese ítem en `items`
 * (`status: 'cancelled'` + el `cancelledAt` de la respuesta) — optimistic
 * update aplicada tras la confirmación del servidor, sin re-fetch
 * completo.
 *
 * Error `409 INVALID_TRANSITION` / `404 BOOKING_NOT_FOUND`: no se muta
 * nada localmente sobre ese ítem — se revalida con un nuevo
 * `GET /bookings` (mismos `filters`/`page`/`limit` vigentes, vía
 * `refetch` de `useBookingsList`), reemplazando `items` por completo, y se
 * muestra el mensaje de error correspondiente (textos ya resueltos para
 * este proyecto — ver ticket TF-8).
 *
 * Otros errores (401/403/500) ya están cubiertos globalmente por el
 * response interceptor (SpecHttp.md §3.2) — no se redefinen aquí.
 */
import { useState } from 'react'
import { cancelBooking } from '../../../api/endpoints/bookingsApi'
import type { Booking } from '../../../api/endpoints/bookingsApi'
import { useBookings } from '../providers/BookingsProvider'
import { normalizeHttpError } from '../../../api/httpErrors'
import { showToast } from '../../../shared/components/Toast'

export const INVALID_TRANSITION_MESSAGE =
  'Esta reserva ya no puede cancelarse en su estado actual. Se actualizó la información con el estado más reciente.'

export const BOOKING_NOT_FOUND_MESSAGE =
  'Esta reserva ya no existe o no te pertenece. Se actualizó la información con el estado más reciente.'

interface UseCancelBookingParams {
  /** Revalidación (SpecBookings.md §5): re-ejecuta GET /bookings con filters/page/limit vigentes. */
  refetch: () => Promise<void>
}

interface UseCancelBookingResult {
  /** `id` del booking cuya cancelación está en curso, o `null`. */
  cancellingId: string | null
  errorMessage: string | null
  confirmCancel: (booking: Booking) => Promise<void>
  clearError: () => void
}

export function useCancelBooking({
  refetch,
}: UseCancelBookingParams): UseCancelBookingResult {
  const { updateItem } = useBookings()
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  /**
   * Invocado al confirmar el modal de cancelación (Context.md §5.5,
   * SpecBookings.md §5, texto literal ya mostrado por el modal antes de
   * llegar aquí).
   */
  async function confirmCancel(booking: Booking) {
    setCancellingId(booking.id)
    setErrorMessage(null)

    try {
      const response = await cancelBooking(booking.id)
      // Optimistic update tras confirmación del servidor (SpecBookings.md §5.2, punto 4).
      updateItem(booking.id, {
        status: response.status,
        cancelledAt: response.cancelledAt,
      })
      showToast.success('Reservación cancelada correctamente.')
    } catch (error) {
      const normalized = normalizeHttpError(error)

      if (normalized.status === 409) {
        // INVALID_TRANSITION: revalidación, no reintento (SpecBookings.md §5.2, punto 5).
        setErrorMessage(INVALID_TRANSITION_MESSAGE)
        showToast.error(INVALID_TRANSITION_MESSAGE)
        await refetch()
      } else if (normalized.status === 404) {
        // BOOKING_NOT_FOUND: mismo principio de revalidación (SpecBookings.md §5.2, punto 6).
        setErrorMessage(BOOKING_NOT_FOUND_MESSAGE)
        showToast.error(BOOKING_NOT_FOUND_MESSAGE)
        await refetch()
      }
      // Otros errores (401/403/500) ya cubiertos por el interceptor
      // global de httpClient.ts (SpecHttp.md §3.2) — no se redefinen aquí.
    } finally {
      setCancellingId(null)
    }
  }

  function clearError() {
    setErrorMessage(null)
  }

  return { cancellingId, errorMessage, confirmCancel, clearError }
}
