import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render } from '@testing-library/react'
import { toast } from 'react-hot-toast'
import { showToast, AppToaster } from './Toast'

/**
 * `react-hot-toast` se mockea por completo: `showToast` es un wrapper fino
 * sobre `toast.success`/`toast.error` (FIX-2) — no debe montarse ningún
 * toast real ni depender de temporizadores internos de la librería.
 */
vi.mock('react-hot-toast', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
  Toaster: vi.fn(() => null),
}))

describe('showToast', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('debería invocar toast.success con el mensaje recibido cuando se llama showToast.success', () => {
    // Given/When: se invoca showToast.success con un mensaje de éxito
    showToast.success('¡Pago aprobado! Tu reservación fue creada.')

    // Then: se delega en toast.success de react-hot-toast con el mismo mensaje
    expect(toast.success).toHaveBeenCalledWith(
      '¡Pago aprobado! Tu reservación fue creada.',
    )
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('debería invocar toast.error con el mensaje recibido cuando se llama showToast.error', () => {
    // Given/When: se invoca showToast.error con un mensaje de error
    showToast.error('No tienes permiso para realizar esta acción')

    // Then: se delega en toast.error de react-hot-toast con el mismo mensaje
    expect(toast.error).toHaveBeenCalledWith(
      'No tienes permiso para realizar esta acción',
    )
    expect(toast.success).not.toHaveBeenCalled()
  })
})

describe('AppToaster', () => {
  it('debería montarse sin lanzar errores', () => {
    // Given/When: se renderiza el wrapper de configuración de react-hot-toast
    // Then: no lanza ninguna excepción durante el render
    expect(() => render(<AppToaster />)).not.toThrow()
  })
})
