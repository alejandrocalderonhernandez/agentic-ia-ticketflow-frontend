/**
 * Schema Zod del formulario de tarjeta (Paso 4 del Purchase Flow —
 * SpecPurchase.md §3).
 *
 * Los 4 campos (`cardNumber`, `expirationDate`, `cvv`, `cardholderName`)
 * son obligatorios. El Spec documenta únicamente el **formato de máscara**
 * de cada campo (`XXXX XXXX XXXX XXXX`, `MM/YY`, 3 dígitos) — no un
 * algoritmo de validación (ej. Luhn para el número de tarjeta, o
 * verificación de que la fecha de expiración no esté en el pasado,
 * SpecPurchase.md §3, §8). No se inventa esa lógica: solo se valida
 * obligatoriedad + el patrón de longitud/formato de la máscara ya
 * autoformateada por `usePaymentForm` (`formatCardNumber`,
 * `formatExpirationDate`).
 */
import { z } from 'zod'

export const cardPaymentSchema = z.object({
  cardNumber: z
    .string()
    .min(1, 'El número de tarjeta es obligatorio')
    .regex(
      /^\d{4} \d{4} \d{4} \d{4}$/,
      'Formato inválido — usa XXXX XXXX XXXX XXXX',
    ),
  expirationDate: z
    .string()
    .min(1, 'La fecha de expiración es obligatoria')
    .regex(/^\d{2}\/\d{2}$/, 'Formato inválido — usa MM/YY'),
  cvv: z
    .string()
    .min(1, 'El CVV es obligatorio')
    .regex(/^\d{3}$/, 'El CVV debe tener 3 dígitos'),
  cardholderName: z.string().min(1, 'El nombre del titular es obligatorio'),
})

export type CardPaymentDetails = z.infer<typeof cardPaymentSchema>
