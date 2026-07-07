/**
 * Hook de formulario de login (SpecAuth.md §1, §2).
 *
 * Encapsula toda la regla de negocio del flujo de login: validación local
 * (Zod) previa al submit, la llamada a `POST /auth/login`, el manejo de
 * éxito (saveToken + redirect a /home) y el manejo de error (401
 * INVALID_CREDENTIALS / 400 VALIDATION_ERROR con mensaje inline). El
 * componente de UI (`LoginPage`) no debe contener ninguna de estas reglas.
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { login } from '../../../api/endpoints/authApi'
import { saveToken } from '../../../api/tokenStorage'
import { normalizeHttpError } from '../../../api/httpErrors'
import type { NormalizedHttpError } from '../../../api/httpErrors'
import { loginSchema } from '../../../schemas/auth.schema'
import type { LoginFormValues } from '../../../schemas/auth.schema'
import { showToast } from '../../../shared/components/Toast'

const INVALID_CREDENTIALS_MESSAGE = 'Email o password inválidos'
const DEFAULT_ERROR_MESSAGE = 'No se pudo iniciar sesión. Intenta nuevamente.'

interface ServerErrorPayload {
  message?: string
}

/**
 * Resuelve el mensaje inline a mostrar según el error normalizado de la
 * llamada a `POST /auth/login` (SpecAuth.md §2.1, pasos 5 y 6).
 */
function resolveLoginErrorMessage(normalized: NormalizedHttpError): string {
  if (normalized.status === 401) {
    return INVALID_CREDENTIALS_MESSAGE
  }

  if (normalized.status === 400) {
    const data = normalized.data as ServerErrorPayload | null
    return data?.message ?? DEFAULT_ERROR_MESSAGE
  }

  return DEFAULT_ERROR_MESSAGE
}

export function useLoginForm() {
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  /**
   * Submit del formulario. react-hook-form + zodResolver ya bloquean la
   * llamada HTTP si la validación local (email/password obligatorios)
   * falla (SpecAuth.md §2.1, paso 2).
   */
  const onSubmit = handleSubmit(async (values) => {
    setServerError(null)

    try {
      const response = await login(values)
      saveToken(response.token)
      navigate('/home', { replace: true })
    } catch (error) {
      const normalized = normalizeHttpError(error)
      const message = resolveLoginErrorMessage(normalized)
      setServerError(message)
      showToast.error(message)
    }
  })

  return {
    register,
    errors,
    isSubmitting,
    serverError,
    onSubmit,
  }
}
