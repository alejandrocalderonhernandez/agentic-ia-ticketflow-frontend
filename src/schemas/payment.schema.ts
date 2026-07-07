/**
 * Schema Zod del formulario de tarjeta (Paso 4 del Purchase Flow —
 * SpecPurchase.md §3; FIX-2).
 *
 * Los 4 campos (`cardNumber`, `expirationDate`, `cvv`, `cardholderName`)
 * son obligatorios. El Spec documentaba originalmente solo el **formato de
 * máscara** de cada campo (`XXXX XXXX XXXX XXXX`, `MM/YY`, 3 dígitos) — no
 * un algoritmo de validación (SpecPurchase.md §3, §8). FIX-2 pide
 * explícitamente, fuera del Spec, dos validaciones más estrictas (ver
 * docs/fix/FIX-2.md):
 * - `expirationDate` ahora viene de un `<input type="month">` nativo
 *   (`YYYY-MM`) en vez del texto enmascarado `MM/YY`.
 * - `cardholderName` debe tener al menos dos palabras (nombre + apellido).
 * No se agrega algoritmo de Luhn ni verificación de fecha futura —
 * eso sigue sin estar pedido ni documentado.
 */
import { z } from 'zod'

/** Nombre + apellido: al menos dos palabras separadas por espacio (FIX-2). */
const CARDHOLDER_NAME_REGEX = /^\p{L}+(?:\s+\p{L}+)+$/u

export const cardPaymentSchema = z.object({
  cardNumber: z
    .string()
    .min(1, 'El número de tarjeta es obligatorio')
    .regex(
      /^\d{4} \d{4} \d{4} \d{4}$/,
      'Formato inválido — usa XXXX XXXX XXXX XXXX',
    ),
  /** `YYYY-MM`, formato nativo de `<input type="month">` (FIX-2). */
  expirationDate: z
    .string()
    .min(1, 'La fecha de expiración es obligatoria')
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Selecciona una fecha de expiración válida'),
  cvv: z
    .string()
    .min(1, 'El CVV es obligatorio')
    .regex(/^\d{3}$/, 'El CVV debe tener 3 dígitos'),
  cardholderName: z
    .string()
    .min(1, 'El nombre del titular es obligatorio')
    .regex(CARDHOLDER_NAME_REGEX, 'Ingresa nombre y apellido (mínimo dos palabras)'),
})

export type CardPaymentDetails = z.infer<typeof cardPaymentSchema>
