import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { useContactDetailsForm } from './useContactDetailsForm'
import { useAuth } from '../../../app/providers/AuthProvider'
import { getCurrentUser } from '../../../api/endpoints/usersApi'
import { usePurchase } from '../providers/PurchaseProvider'
import type { CurrentUser } from '../../../api/endpoints/usersApi'
import type { ContactDetails } from '../../../schemas/user.schema'

/**
 * useAuth, getCurrentUser (GET /users/me) y usePurchase se mockean por
 * completo: el hook nunca debe golpear el backend real ni depender del
 * Provider real durante el test (CLAUDE.md / SpecPurchase.md §3, §5).
 */
vi.mock('../../../app/providers/AuthProvider', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../../../api/endpoints/usersApi', () => ({
  getCurrentUser: vi.fn(),
}))

vi.mock('../providers/PurchaseProvider', () => ({
  usePurchase: vi.fn(),
}))

const mockUser: CurrentUser = {
  id: 'usr-001',
  name: 'Sofía',
  lastname: 'Hernández',
  email: 'sofia.hernandez@ticketflow.com',
  phone: '+525511223344',
}

/**
 * Harness mínimo: conecta `register`/`onSubmit` a inputs reales para poder
 * asertar el prellenado y la validación tal como lo haría el DOM, sin
 * repetir el markup de `ContactDetailsForm` (cubierto solo con render
 * básico en su propio test).
 */
function ContactDetailsFormHarness({ onNext }: { onNext: () => void }) {
  const { register, errors, isSubmitting, isSubmitSuccessful, onSubmit } =
    useContactDetailsForm({ onNext })

  return (
    <form onSubmit={onSubmit}>
      <input aria-label="name" {...register('name')} />
      {errors.name && <span>{errors.name.message}</span>}
      <input aria-label="lastname" {...register('lastname')} />
      {errors.lastname && <span>{errors.lastname.message}</span>}
      <input aria-label="email" {...register('email')} />
      {errors.email && <span>{errors.email.message}</span>}
      <input aria-label="phone" {...register('phone')} />
      {errors.phone && <span>{errors.phone.message}</span>}
      <button type="submit" disabled={isSubmitting}>
        Next
      </button>
      {isSubmitSuccessful && <span>success</span>}
    </form>
  )
}

function renderHarness(onNext: Mock = vi.fn()) {
  return { onNext, ...render(<ContactDetailsFormHarness onNext={onNext} />) }
}

describe('useContactDetailsForm', () => {
  const setContactDetailsMock = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    ;(usePurchase as Mock).mockReturnValue({
      selectedEvent: null,
      contactDetails: null,
      setSelectedEvent: vi.fn(),
      setContactDetails: setContactDetailsMock,
    })
  })

  describe('prellenado', () => {
    it('debería prellenar el formulario con auth.user sin llamar a getCurrentUser cuando auth.user está presente', async () => {
      // Given: auth.user ya está poblado (SpecPurchase.md §3, TF-4)
      ;(useAuth as Mock).mockReturnValue({
        user: mockUser,
        isAuthenticated: true,
        setUser: vi.fn(),
        resetUser: vi.fn(),
      })

      // When: se monta el formulario
      renderHarness()

      // Then: los campos se prellenan con los valores de auth.user, sin fallback
      await waitFor(() => {
        expect(screen.getByLabelText('name')).toHaveValue(mockUser.name)
      })
      expect(screen.getByLabelText('lastname')).toHaveValue(mockUser.lastname)
      expect(screen.getByLabelText('email')).toHaveValue(mockUser.email)
      expect(screen.getByLabelText('phone')).toHaveValue(mockUser.phone)
      expect(getCurrentUser).not.toHaveBeenCalled()
    })

    it('debería hacer fallback a getCurrentUser y prellenar el formulario cuando auth.user es null', async () => {
      // Given: auth.user es null (caso borde, SpecPurchase.md §5) y el fallback resuelve
      ;(useAuth as Mock).mockReturnValue({
        user: null,
        isAuthenticated: false,
        setUser: vi.fn(),
        resetUser: vi.fn(),
      })
      ;(getCurrentUser as Mock).mockResolvedValue(mockUser)

      // When: se monta el formulario
      renderHarness()

      // Then: se invoca el fallback y los campos se prellenan con su respuesta
      await waitFor(() => {
        expect(getCurrentUser).toHaveBeenCalledTimes(1)
      })
      await waitFor(() => {
        expect(screen.getByLabelText('name')).toHaveValue(mockUser.name)
      })
      expect(screen.getByLabelText('email')).toHaveValue(mockUser.email)
    })

    it('debería dejar el formulario vacío y editable, sin romper, cuando el fallback getCurrentUser también falla', async () => {
      // Given: auth.user es null y el fallback rechaza con un error de red
      ;(useAuth as Mock).mockReturnValue({
        user: null,
        isAuthenticated: false,
        setUser: vi.fn(),
        resetUser: vi.fn(),
      })
      ;(getCurrentUser as Mock).mockRejectedValue(new Error('Network Error'))

      // When: se monta el formulario
      renderHarness()

      // Then: no se rompe el render y los campos permanecen vacíos, editables
      await waitFor(() => {
        expect(getCurrentUser).toHaveBeenCalledTimes(1)
      })
      expect(screen.getByLabelText('name')).toHaveValue('')
      expect(screen.getByLabelText('lastname')).toHaveValue('')
      expect(screen.getByLabelText('email')).toHaveValue('')
      expect(screen.getByLabelText('phone')).toHaveValue('')
      fireEvent.change(screen.getByLabelText('name'), {
        target: { value: 'Nuevo Nombre' },
      })
      expect(screen.getByLabelText('name')).toHaveValue('Nuevo Nombre')
    })

    it('no debería sobreescribir el formulario con auth.user cuando ya existe contactDetails en el slice purchase (volver del Paso 1)', async () => {
      // Given: el usuario ya completó este paso antes (contactDetails ya poblado)
      const existingContactDetails: ContactDetails = {
        name: 'Editado',
        lastname: 'Manualmente',
        email: 'editado@ticketflow.com',
        phone: '+525500000000',
      }
      ;(usePurchase as Mock).mockReturnValue({
        selectedEvent: null,
        contactDetails: existingContactDetails,
        setSelectedEvent: vi.fn(),
        setContactDetails: setContactDetailsMock,
      })
      ;(useAuth as Mock).mockReturnValue({
        user: mockUser,
        isAuthenticated: true,
        setUser: vi.fn(),
        resetUser: vi.fn(),
      })

      // When: se monta el formulario
      renderHarness()

      // Then: se preserva la corrección ya hecha en el slice, sin sobreescribir con auth.user
      await waitFor(() => {
        expect(screen.getByLabelText('name')).toHaveValue(
          existingContactDetails.name,
        )
      })
      expect(screen.getByLabelText('email')).toHaveValue(
        existingContactDetails.email,
      )
      expect(getCurrentUser).not.toHaveBeenCalled()
    })
  })

  describe('submit', () => {
    it('no debería llamar a setContactDetails ni a onNext cuando se hace submit con todos los campos vacíos', async () => {
      // Given: auth.user es null y sin fallback disponible, formulario queda vacío
      ;(useAuth as Mock).mockReturnValue({
        user: null,
        isAuthenticated: false,
        setUser: vi.fn(),
        resetUser: vi.fn(),
      })
      ;(getCurrentUser as Mock).mockRejectedValue(new Error('Network Error'))
      const onNext = vi.fn()
      renderHarness(onNext)

      await waitFor(() => {
        expect(getCurrentUser).toHaveBeenCalledTimes(1)
      })

      // When: se hace submit sin completar ningún campo
      fireEvent.click(screen.getByRole('button', { name: 'Next' }))

      // Then: la validación de Zod (contactDetailsSchema) bloquea el submit
      await waitFor(() => {
        expect(screen.getByText('El nombre es obligatorio')).toBeInTheDocument()
      })
      expect(setContactDetailsMock).not.toHaveBeenCalled()
      expect(onNext).not.toHaveBeenCalled()
    })

    it('debería llamar a setContactDetails con los valores y a onNext cuando el submit es válido', async () => {
      // Given: el formulario prellenado con auth.user
      ;(useAuth as Mock).mockReturnValue({
        user: mockUser,
        isAuthenticated: true,
        setUser: vi.fn(),
        resetUser: vi.fn(),
      })
      const onNext = vi.fn()
      renderHarness(onNext)

      await waitFor(() => {
        expect(screen.getByLabelText('name')).toHaveValue(mockUser.name)
      })

      // When: se edita el email y se hace submit
      fireEvent.change(screen.getByLabelText('email'), {
        target: { value: 'nuevo.email@ticketflow.com' },
      })
      fireEvent.click(screen.getByRole('button', { name: 'Next' }))

      // Then: se invoca setContactDetails con los valores del formulario y onNext
      await waitFor(() => {
        expect(setContactDetailsMock).toHaveBeenCalledWith({
          name: mockUser.name,
          lastname: mockUser.lastname,
          email: 'nuevo.email@ticketflow.com',
          phone: mockUser.phone,
        })
      })
      expect(onNext).toHaveBeenCalledTimes(1)
    })
  })
})
