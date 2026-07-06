import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ContactDetailsForm from './ContactDetailsForm'
import { useContactDetailsForm } from '../hooks/useContactDetailsForm'

/**
 * ContactDetailsForm es un componente de UI puro: toda la regla de negocio
 * (prellenado, fallback, validación, mutación de contactDetails) vive en
 * useContactDetailsForm, ya cubierto por su propio test. Aquí solo se
 * verifica render básico — qué se muestra/oculta, disabled y aria-invalid
 * (SpecPurchase.md §3).
 */
vi.mock('../hooks/useContactDetailsForm', () => ({
  useContactDetailsForm: vi.fn(),
}))

function register(name: string) {
  return { name, onChange: vi.fn(), onBlur: vi.fn(), ref: vi.fn() }
}

function setupHookMock(overrides: Partial<ReturnType<typeof useContactDetailsForm>> = {}) {
  ;(useContactDetailsForm as Mock).mockReturnValue({
    register,
    errors: {},
    isSubmitting: false,
    isSubmitSuccessful: false,
    onSubmit: vi.fn((event?: { preventDefault?: () => void }) => {
      event?.preventDefault?.()
    }),
    ...overrides,
  })
}

describe('ContactDetailsForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('debería renderizar los 4 campos del formulario (name, lastname, email, phone)', () => {
    // Given: el hook sin errores ni estado de envío
    setupHookMock()

    // When: se renderiza ContactDetailsForm
    render(<ContactDetailsForm onBack={vi.fn()} onNext={vi.fn()} />)

    // Then: los 4 campos obligatorios están presentes (SpecPurchase.md §3)
    expect(screen.getByLabelText('First name')).toBeInTheDocument()
    expect(screen.getByLabelText('Last name')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByLabelText('Phone')).toBeInTheDocument()
  })

  it('debería mostrar los mensajes de error y aria-invalid cuando el hook reporta errores de validación', () => {
    // Given: el hook reporta errores de Zod para todos los campos
    setupHookMock({
      errors: {
        name: { type: 'too_small', message: 'El nombre es obligatorio' },
        lastname: { type: 'too_small', message: 'El apellido es obligatorio' },
        email: { type: 'too_small', message: 'El email es obligatorio' },
        phone: { type: 'too_small', message: 'El teléfono es obligatorio' },
      },
    } as never)

    // When: se renderiza ContactDetailsForm
    render(<ContactDetailsForm onBack={vi.fn()} onNext={vi.fn()} />)

    // Then: cada campo muestra su mensaje de error y aria-invalid=true
    expect(screen.getByText('El nombre es obligatorio')).toBeInTheDocument()
    expect(screen.getByText('El apellido es obligatorio')).toBeInTheDocument()
    expect(screen.getByText('El email es obligatorio')).toBeInTheDocument()
    expect(screen.getByText('El teléfono es obligatorio')).toBeInTheDocument()
    expect(screen.getByLabelText('First name')).toHaveAttribute(
      'aria-invalid',
      'true',
    )
  })

  it('no debería mostrar mensajes de error cuando no hay errores', () => {
    // Given: el hook sin errores
    setupHookMock()

    // When: se renderiza ContactDetailsForm
    render(<ContactDetailsForm onBack={vi.fn()} onNext={vi.fn()} />)

    // Then: ningún campo muestra aria-invalid=true
    expect(screen.getByLabelText('First name')).toHaveAttribute(
      'aria-invalid',
      'false',
    )
  })

  it('debería deshabilitar el botón Next mientras isSubmitting es true', () => {
    // Given: el hook reporta un submit en curso
    setupHookMock({ isSubmitting: true })

    // When: se renderiza ContactDetailsForm
    render(<ContactDetailsForm onBack={vi.fn()} onNext={vi.fn()} />)

    // Then: el botón Next queda deshabilitado
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('debería habilitar el botón Next cuando isSubmitting es false', () => {
    // Given: el hook sin submit en curso
    setupHookMock({ isSubmitting: false })

    // When: se renderiza ContactDetailsForm
    render(<ContactDetailsForm onBack={vi.fn()} onNext={vi.fn()} />)

    // Then: el botón Next está habilitado
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
  })

  it('debería mostrar el mensaje de éxito con role status cuando isSubmitSuccessful es true', () => {
    // Given: el hook reporta un submit exitoso
    setupHookMock({ isSubmitSuccessful: true })

    // When: se renderiza ContactDetailsForm
    render(<ContactDetailsForm onBack={vi.fn()} onNext={vi.fn()} />)

    // Then: se muestra el mensaje de éxito accesible vía role status
    expect(screen.getByRole('status')).toHaveTextContent(
      'Datos de contacto guardados.',
    )
  })

  it('no debería mostrar el mensaje de éxito cuando isSubmitSuccessful es false', () => {
    // Given: el hook sin submit exitoso aún
    setupHookMock({ isSubmitSuccessful: false })

    // When: se renderiza ContactDetailsForm
    render(<ContactDetailsForm onBack={vi.fn()} onNext={vi.fn()} />)

    // Then: no se muestra el mensaje de éxito
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('debería invocar onBack al hacer click en el botón Back', () => {
    // Given: el hook con estado por defecto
    setupHookMock()
    const onBack = vi.fn()

    // When: se renderiza ContactDetailsForm y se hace click en Back
    render(<ContactDetailsForm onBack={onBack} onNext={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))

    // Then: se invoca el callback onBack recibido por props (navegación Paso 2 -> Paso 1)
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('debería invocar el onSubmit del hook al enviar el formulario', () => {
    // Given: el hook con un onSubmit espiable
    const onSubmitMock = vi.fn((event?: { preventDefault?: () => void }) => {
      event?.preventDefault?.()
    })
    setupHookMock({ onSubmit: onSubmitMock })

    // When: se renderiza ContactDetailsForm y se hace click en Next (submit)
    render(<ContactDetailsForm onBack={vi.fn()} onNext={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    // Then: se invoca el onSubmit expuesto por useContactDetailsForm
    expect(onSubmitMock).toHaveBeenCalledTimes(1)
  })
})
