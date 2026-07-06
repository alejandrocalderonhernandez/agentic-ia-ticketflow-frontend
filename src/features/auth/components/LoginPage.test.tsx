import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import LoginPage from './LoginPage'
import { useLoginForm } from '../hooks/useLoginForm'

/**
 * useLoginForm se mockea por completo: LoginPage es un componente de UI
 * puro (no contiene lógica de negocio, ya cubierta en useLoginForm.test.tsx)
 * salvo por el toggle local de mostrar/ocultar password, que sí se testea
 * aquí.
 */
vi.mock('../hooks/useLoginForm', () => ({
  useLoginForm: vi.fn(),
}))

function mockUseLoginForm(overrides = {}) {
  ;(useLoginForm as Mock).mockReturnValue({
    register: vi.fn().mockReturnValue({}),
    errors: {},
    isSubmitting: false,
    serverError: null,
    onSubmit: vi.fn(),
    ...overrides,
  })
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('debería renderizar el input de password oculto (type="password") por defecto', () => {
    // Given: el formulario aún no ha alternado la visibilidad del password
    mockUseLoginForm()

    // When: se renderiza LoginPage
    render(<LoginPage />)

    // Then: el input de password está oculto por defecto
    const passwordInput = screen.getByLabelText('Password')
    expect(passwordInput).toHaveAttribute('type', 'password')
    expect(
      screen.getByRole('button', { name: 'Mostrar contraseña' }),
    ).toBeInTheDocument()
  })

  it('debería mostrar el password en texto plano al hacer click en el toggle, y volver a ocultarlo al hacer click de nuevo', () => {
    // Given: LoginPage renderizado con su estado inicial
    mockUseLoginForm()
    render(<LoginPage />)
    const toggleButton = screen.getByRole('button', {
      name: 'Mostrar contraseña',
    })

    // When: se hace click en el toggle de mostrar contraseña
    fireEvent.click(toggleButton)

    // Then: el input pasa a type="text" y el label del botón cambia
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text')
    const hideButton = screen.getByRole('button', {
      name: 'Ocultar contraseña',
    })
    expect(hideButton).toBeInTheDocument()

    // When: se hace click nuevamente en el toggle
    fireEvent.click(hideButton)

    // Then: el input vuelve a ocultarse
    expect(screen.getByLabelText('Password')).toHaveAttribute(
      'type',
      'password',
    )
  })

  it('debería mostrar el mensaje de error del servidor cuando serverError no es null', () => {
    // Given: useLoginForm retorna un serverError (ej. credenciales inválidas)
    mockUseLoginForm({ serverError: 'Email o password inválidos' })

    // When: se renderiza LoginPage
    render(<LoginPage />)

    // Then: el mensaje de error se muestra dentro de un elemento con rol alert
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Email o password inválidos',
    )
  })

  it('debería invocar onSubmit al enviar el formulario', () => {
    // Given: un onSubmit espiable
    const onSubmitMock = vi.fn((event) => event?.preventDefault?.())
    mockUseLoginForm({ onSubmit: onSubmitMock })
    render(<LoginPage />)

    // When: se hace submit del formulario
    fireEvent.submit(screen.getByRole('button', { name: 'Sign in' }).closest('form')!)

    // Then: se delega el submit al hook
    expect(onSubmitMock).toHaveBeenCalledTimes(1)
  })

  it('debería mostrar los errores de validación local de email y password cuando existen en formState.errors', () => {
    // Given: react-hook-form/Zod reportan errores de campo obligatorio (SpecAuth.md §1)
    mockUseLoginForm({
      errors: {
        email: { message: 'El correo es obligatorio' },
        password: { message: 'La contraseña es obligatoria' },
      },
    })

    // When: se renderiza LoginPage
    render(<LoginPage />)

    // Then: ambos mensajes de error de campo se muestran inline, sin llamada HTTP
    expect(screen.getByText('El correo es obligatorio')).toBeInTheDocument()
    expect(
      screen.getByText('La contraseña es obligatoria'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(screen.getByLabelText('Password')).toHaveAttribute(
      'aria-invalid',
      'true',
    )
  })

  it('debería deshabilitar el botón submit y mostrar "Signing in..." cuando isSubmitting es true', () => {
    // Given: el submit está en curso
    mockUseLoginForm({ isSubmitting: true })

    // When: se renderiza LoginPage
    render(<LoginPage />)

    // Then: el botón refleja el estado de carga y queda deshabilitado
    const button = screen.getByRole('button', { name: 'Signing in...' })
    expect(button).toBeDisabled()
  })

  it('no debería mostrar ningún mensaje de error del servidor cuando serverError es null', () => {
    // Given: estado inicial sin error de servidor
    mockUseLoginForm()

    // When: se renderiza LoginPage
    render(<LoginPage />)

    // Then: no existe ningún elemento con rol alert
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
