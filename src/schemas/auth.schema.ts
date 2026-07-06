/**
 * Schema Zod de autenticación (login).
 *
 * Validación local previa al submit (SpecAuth.md §1): email y password
 * son obligatorios. No valida formato de email ni reglas adicionales —
 * el Spec solo exige la obligatoriedad de ambos campos.
 */
import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().min(1, 'El correo es obligatorio'),
  password: z.string().min(1, 'La contraseña es obligatoria'),
})

export type LoginFormValues = z.infer<typeof loginSchema>
