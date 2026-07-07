/**
 * Schema Zod de datos de contacto (Paso 2 del Purchase Flow).
 *
 * SpecPurchase.md §3 — Paso 2 "Tus Datos": los 4 campos (`name`, `lastname`,
 * `email`, `phone`) son obligatorios. El Spec señala explícitamente en §8
 * que no hay un formato de validación adicional documentado — a partir de
 * FIX-2 se agrega validación de formato (regex) para `email`/`phone`, una
 * decisión pedida explícitamente fuera del Spec (ver docs/fix/FIX-2.md).
 *
 * Los nombres de campo (`name`/`lastname`) se mantienen consistentes con
 * `CurrentUser` (`src/api/endpoints/usersApi.ts`), fuente del prellenado.
 */
import { z } from 'zod'

/** Formato pragmático `local@dominio.tld` (FIX-2). */
const EMAIL_REGEX = /^[\w.+-]+@[\w-]+\.[a-zA-Z]{2,}$/

/** Dígitos, con `+` internacional opcional, 7 a 15 dígitos (FIX-2, ej. `+525511223344`). */
const PHONE_REGEX = /^\+?\d{7,15}$/

export const contactDetailsSchema = z.object({
  name: z.string().min(1, 'El nombre es obligatorio'),
  lastname: z.string().min(1, 'El apellido es obligatorio'),
  email: z
    .string()
    .min(1, 'El email es obligatorio')
    .regex(EMAIL_REGEX, 'Ingresa un email válido (ej. nombre@dominio.com)'),
  phone: z
    .string()
    .min(1, 'El teléfono es obligatorio')
    .regex(PHONE_REGEX, 'Ingresa un teléfono válido (7 a 15 dígitos, + opcional)'),
})

export type ContactDetails = z.infer<typeof contactDetailsSchema>
