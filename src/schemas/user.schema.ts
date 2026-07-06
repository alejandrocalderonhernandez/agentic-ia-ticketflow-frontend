/**
 * Schema Zod de datos de contacto (Paso 2 del Purchase Flow).
 *
 * SpecPurchase.md §3 — Paso 2 "Tus Datos": los 4 campos (`name`, `lastname`,
 * `email`, `phone`) son obligatorios. El Spec señala explícitamente en §8
 * que no hay un formato de validación adicional documentado (ej. patrón de
 * email o teléfono) — no se inventa esa regla, solo se valida obligatoriedad
 * (mismo patrón que `src/schemas/auth.schema.ts`, `loginSchema`).
 *
 * Los nombres de campo (`name`/`lastname`) se mantienen consistentes con
 * `CurrentUser` (`src/api/endpoints/usersApi.ts`), fuente del prellenado.
 */
import { z } from 'zod'

export const contactDetailsSchema = z.object({
  name: z.string().min(1, 'El nombre es obligatorio'),
  lastname: z.string().min(1, 'El apellido es obligatorio'),
  email: z.string().min(1, 'El email es obligatorio'),
  phone: z.string().min(1, 'El teléfono es obligatorio'),
})

export type ContactDetails = z.infer<typeof contactDetailsSchema>
