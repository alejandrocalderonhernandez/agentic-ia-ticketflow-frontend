/**
 * Schemas Zod de My Bookings (/bookings) — SpecBookings.md §1, §2, §3, §7;
 * SpecState.md §5.
 *
 * `bookingStatusSchema`/`bookingDateSchema` validan, campo por campo, los
 * filtros que llegan desde la URL (`useBookingsFilters.ts` vía
 * `src/features/bookings/utils/bookingsQueryParams.ts`) antes de
 * sincronizarlos con el slice `bookings` — un query param manipulado a
 * mano o un enlace compartido corrupto no debe invalidar el resto de
 * filtros válidos (se descarta solo el campo afectado, no todo el
 * objeto).
 *
 * `bookingsPageParamSchema`/`bookingsLimitParamSchema` normalizan `page` y
 * `limit` (Postman collection: `page` default `1`; `limit` default `10`,
 * máximo `50`, clamped por el servidor) con `.catch()` para caer siempre a
 * un valor por defecto válido ante un query param ausente o corrupto.
 */
import { z } from 'zod'

/** `confirmed | pending | cancelled` (Postman collection, `GetBookingsParams.status`). */
export const bookingStatusSchema = z.enum(['confirmed', 'pending', 'cancelled'])

/** Formato `YYYY-MM-DD`, inclusive (SpecBookings.md §1, `dateFrom`/`dateTo`). */
export const bookingDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener el formato YYYY-MM-DD')

export const bookingsPageParamSchema = z.coerce.number().int().min(1).catch(1)

export const bookingsLimitParamSchema = z.coerce
  .number()
  .int()
  .min(1)
  .max(50)
  .catch(10)
