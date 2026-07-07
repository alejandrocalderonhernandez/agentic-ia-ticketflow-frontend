import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import type { ReactNode } from 'react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useLoginForm } from './useLoginForm'
import { login } from '../../../api/endpoints/authApi'
import { saveToken } from '../../../api/tokenStorage'
import { showToast } from '../../../shared/components/Toast'

/**
 * useNavigate se mockea (manteniendo el resto de react-router-dom real, en
 * particular MemoryRouter) para poder asertar la redirección de negocio
 * (SpecAuth.md §2.1 paso 4) sin necesitar un árbol de rutas real.
 */
const navigateMock = vi.fn()

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return {
    ...actual,
    useNavigate: () => navigateMock,
  }
})

/**
 * login/saveToken se mockean por completo: el hook nunca debe golpear el
 * backend real ni tocar localStorage directamente durante el test.
 */
vi.mock('../../../api/endpoints/authApi', () => ({
  login: vi.fn(),
}))

vi.mock('../../../api/tokenStorage', () => ({
  saveToken: vi.fn(),
}))

/**
 * showToast (FIX-2, sobre react-hot-toast) se mockea por completo: el hook
 * nunca debe disparar un toast real durante el test.
 */
vi.mock('../../../shared/components/Toast', () => ({
  showToast: { success: vi.fn(), error: vi.fn() },
}))

function wrapper({ children }: { children: ReactNode }) {
  return <MemoryRouter>{children}</MemoryRouter>
}

function errorWithResponse(status: number, data: unknown) {
  return {
    isAxiosError: true,
    message: `Request failed with status code ${status}`,
    response: { status, statusText: 'Error', data, headers: {}, config: {} },
  }
}

/**
 * Simula la interacción de un usuario completando ambos campos del
 * formulario y haciendo submit, usando los handlers que retorna `register`
 * (mismo mecanismo que usaría un <input {...register('email')} /> real).
 */
async function fillAndSubmit(
  result: { current: ReturnType<typeof useLoginForm> },
  email: string,
  password: string,
) {
  const emailField = result.current.register('email')
  const passwordField = result.current.register('password')

  await act(async () => {
    await emailField.onChange({
      target: { name: 'email', value: email },
    } as never)
    await passwordField.onChange({
      target: { name: 'password', value: password },
    } as never)
  })

  await act(async () => {
    await result.current.onSubmit()
  })
}

describe('useLoginForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('validación local (sin llamada HTTP)', () => {
    it('no debería llamar a login ni navegar cuando el email y el password están vacíos (valores por defecto)', async () => {
      // Given: el hook se monta con sus defaultValues ('' , '')
      const { result } = renderHook(() => useLoginForm(), { wrapper })

      // When: se hace submit sin completar ningún campo
      await act(async () => {
        await result.current.onSubmit()
      })

      // Then: la validación local de Zod bloquea el submit — no hay llamada HTTP ni navegación
      await waitFor(() => {
        expect(result.current.errors.email).toBeDefined()
        expect(result.current.errors.password).toBeDefined()
      })
      expect(login).not.toHaveBeenCalled()
      expect(navigateMock).not.toHaveBeenCalled()
      expect(saveToken).not.toHaveBeenCalled()
      expect(showToast.error).not.toHaveBeenCalled()
    })

    it('no debería llamar a login cuando el email está presente pero el password está vacío', async () => {
      // Given/When: se completa solo el email y se hace submit
      const { result } = renderHook(() => useLoginForm(), { wrapper })
      await fillAndSubmit(result, 'sofia.hernandez@ticketflow.com', '')

      // Then: la validación local bloquea el submit por el password faltante
      await waitFor(() => {
        expect(result.current.errors.password).toBeDefined()
      })
      expect(login).not.toHaveBeenCalled()
      expect(navigateMock).not.toHaveBeenCalled()
    })

    it('no debería llamar a login cuando el password está presente pero el email está vacío', async () => {
      // Given/When: se completa solo el password y se hace submit
      const { result } = renderHook(() => useLoginForm(), { wrapper })
      await fillAndSubmit(result, '', 'ticket123')

      // Then: la validación local bloquea el submit por el email faltante
      await waitFor(() => {
        expect(result.current.errors.email).toBeDefined()
      })
      expect(login).not.toHaveBeenCalled()
      expect(navigateMock).not.toHaveBeenCalled()
    })
  })

  describe('onSubmit — credenciales correctas (200)', () => {
    it('debería llamar a login, guardar el token y navegar a /home cuando las credenciales son correctas', async () => {
      // Given: login resuelve con un LoginResponse válido (SpecAuth.md §2.1 paso 4)
      const responseData = {
        token: 'tok_550e8400-e29b-41d4-a716-446655440000',
        user: {
          id: 'usr-001',
          name: 'Sofía',
          lastname: 'Hernández',
          email: 'sofia.hernandez@ticketflow.com',
          phone: '+525511223344',
        },
      }
      ;(login as Mock).mockResolvedValue(responseData)

      const { result } = renderHook(() => useLoginForm(), { wrapper })

      // When: se completan ambos campos y se hace submit
      await fillAndSubmit(
        result,
        'sofia.hernandez@ticketflow.com',
        'ticket123',
      )

      // Then: se invoca login con el payload correcto, se guarda el token y se navega a /home
      await waitFor(() => {
        expect(login).toHaveBeenCalledWith({
          email: 'sofia.hernandez@ticketflow.com',
          password: 'ticket123',
        })
      })
      expect(saveToken).toHaveBeenCalledWith(responseData.token)
      expect(navigateMock).toHaveBeenCalledWith('/home', { replace: true })
      expect(result.current.serverError).toBeNull()
    })

    it('debería limpiar cualquier serverError previo al reintentar el submit', async () => {
      // Given: un primer intento fallido que deja un serverError seteado
      ;(login as Mock).mockRejectedValueOnce(
        errorWithResponse(401, {
          error: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password',
        }),
      )
      const { result } = renderHook(() => useLoginForm(), { wrapper })
      await fillAndSubmit(result, 'sofia.hernandez@ticketflow.com', 'wrong')

      await waitFor(() => {
        expect(result.current.serverError).toBe('Email o password inválidos')
      })

      // When: se reintenta con credenciales correctas
      ;(login as Mock).mockResolvedValueOnce({
        token: 'tok_abc',
        user: {
          id: 'usr-001',
          name: 'Sofía',
          lastname: 'Hernández',
          email: 'sofia.hernandez@ticketflow.com',
          phone: '+525511223344',
        },
      })
      await fillAndSubmit(
        result,
        'sofia.hernandez@ticketflow.com',
        'ticket123',
      )

      // Then: el serverError se limpia y la navegación ocurre normalmente
      await waitFor(() => {
        expect(result.current.serverError).toBeNull()
      })
      expect(navigateMock).toHaveBeenCalledWith('/home', { replace: true })
    })
  })

  describe('onSubmit — credenciales incorrectas (401 INVALID_CREDENTIALS)', () => {
    it('debería mostrar "Email o password inválidos" y no navegar cuando el backend responde 401', async () => {
      // Given: login rechaza con un 401 INVALID_CREDENTIALS (SpecAuth.md §2.1 paso 5)
      ;(login as Mock).mockRejectedValue(
        errorWithResponse(401, {
          error: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password',
        }),
      )
      const { result } = renderHook(() => useLoginForm(), { wrapper })

      // When: se completan los campos y se hace submit
      await fillAndSubmit(
        result,
        'sofia.hernandez@ticketflow.com',
        'wrong-password',
      )

      // Then: se muestra el mensaje fijo de credenciales inválidas, sin navegar ni guardar token
      await waitFor(() => {
        expect(result.current.serverError).toBe('Email o password inválidos')
      })
      expect(navigateMock).not.toHaveBeenCalled()
      expect(saveToken).not.toHaveBeenCalled()

      // Then: se notifica el mismo mensaje vía showToast.error (FIX-2)
      expect(showToast.error).toHaveBeenCalledWith('Email o password inválidos')
    })
  })

  describe('onSubmit — error de validación de servidor (400 VALIDATION_ERROR)', () => {
    it('debería mostrar el mensaje del payload del servidor cuando el backend responde 400 con message', async () => {
      // Given: login rechaza con un 400 VALIDATION_ERROR con mensaje explícito (SpecAuth.md §2.1 paso 6)
      ;(login as Mock).mockRejectedValue(
        errorWithResponse(400, {
          error: 'VALIDATION_ERROR',
          message: 'email and password are required',
        }),
      )
      const { result } = renderHook(() => useLoginForm(), { wrapper })

      // When: se completan los campos y se hace submit (caso defensivo — la validación local ya debería prevenirlo)
      await fillAndSubmit(result, 'foo@bar.com', 'somepassword')

      // Then: se muestra el mensaje literal enviado por el servidor
      await waitFor(() => {
        expect(result.current.serverError).toBe(
          'email and password are required',
        )
      })
      expect(navigateMock).not.toHaveBeenCalled()

      // Then: se notifica el mismo mensaje vía showToast.error (FIX-2)
      expect(showToast.error).toHaveBeenCalledWith(
        'email and password are required',
      )
    })

    it('debería mostrar el mensaje default cuando el backend responde 400 sin mensaje en el payload', async () => {
      // Given: login rechaza con un 400 cuyo payload no trae `message`
      ;(login as Mock).mockRejectedValue(errorWithResponse(400, {}))
      const { result } = renderHook(() => useLoginForm(), { wrapper })

      // When: se completan los campos y se hace submit
      await fillAndSubmit(result, 'foo@bar.com', 'somepassword')

      // Then: se usa el mensaje default, ya que el payload no trae uno propio
      await waitFor(() => {
        expect(result.current.serverError).toBe(
          'No se pudo iniciar sesión. Intenta nuevamente.',
        )
      })
    })

    it('debería mostrar el mensaje default cuando el backend responde 400 con data null', async () => {
      // Given: login rechaza con un 400 sin body de respuesta (data null tras normalizar)
      ;(login as Mock).mockRejectedValue(errorWithResponse(400, null))
      const { result } = renderHook(() => useLoginForm(), { wrapper })

      // When: se completan los campos y se hace submit
      await fillAndSubmit(result, 'foo@bar.com', 'somepassword')

      // Then: se usa el mensaje default
      await waitFor(() => {
        expect(result.current.serverError).toBe(
          'No se pudo iniciar sesión. Intenta nuevamente.',
        )
      })
    })
  })

  describe('onSubmit — cualquier otro status de error', () => {
    it('debería mostrar el mensaje default cuando el backend responde 500', async () => {
      // Given: login rechaza con un error inesperado del servidor
      ;(login as Mock).mockRejectedValue(
        errorWithResponse(500, { error: 'INTERNAL_ERROR' }),
      )
      const { result } = renderHook(() => useLoginForm(), { wrapper })

      // When: se completan los campos y se hace submit
      await fillAndSubmit(result, 'foo@bar.com', 'somepassword')

      // Then: se usa el mensaje default, ya que 500 no tiene manejo especial
      await waitFor(() => {
        expect(result.current.serverError).toBe(
          'No se pudo iniciar sesión. Intenta nuevamente.',
        )
      })
      expect(navigateMock).not.toHaveBeenCalled()

      // Then: se notifica el mensaje default vía showToast.error (FIX-2)
      expect(showToast.error).toHaveBeenCalledWith(
        'No se pudo iniciar sesión. Intenta nuevamente.',
      )
    })

    it('debería mostrar el mensaje default cuando ocurre un error de red sin status (sin response)', async () => {
      // Given: login rechaza con un error sin respuesta del servidor (timeout / network error)
      ;(login as Mock).mockRejectedValue(new Error('Network Error'))
      const { result } = renderHook(() => useLoginForm(), { wrapper })

      // When: se completan los campos y se hace submit
      await fillAndSubmit(result, 'foo@bar.com', 'somepassword')

      // Then: se usa el mensaje default
      await waitFor(() => {
        expect(result.current.serverError).toBe(
          'No se pudo iniciar sesión. Intenta nuevamente.',
        )
      })
    })
  })
})
