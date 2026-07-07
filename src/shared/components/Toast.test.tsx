import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render } from '@testing-library/react'
import { toast } from 'react-hot-toast'
import { showToast, AppToaster } from './Toast'

/**
 * `react-hot-toast` se mockea por completo. Desde SpecUI.md §7.1, `showToast`
 * renderiza contenido propio (vidrio + acento lateral + botón de cierre) vía
 * `toast.custom()` en vez del `ToastBar` por defecto — se verifica que se
 * delega en `toast.custom` con un renderer, no que se monte un toast real.
 */
vi.mock('react-hot-toast', () => ({
  toast: { custom: vi.fn(), dismiss: vi.fn() },
  Toaster: vi.fn(() => null),
}))

describe('showToast', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('debería delegar en toast.custom cuando se llama showToast.success', () => {
    // Given/When: se invoca showToast.success con un mensaje de éxito
    showToast.success('¡Pago aprobado! Tu reservación fue creada.')

    // Then: se delega en toast.custom de react-hot-toast (un único toast)
    expect(toast.custom).toHaveBeenCalledTimes(1)
    expect(toast.custom).toHaveBeenCalledWith(expect.any(Function))
  })

  it('debería delegar en toast.custom cuando se llama showToast.error', () => {
    // Given/When: se invoca showToast.error con un mensaje de error
    showToast.error('No tienes permiso para realizar esta acción')

    // Then: se delega en toast.custom de react-hot-toast (un único toast)
    expect(toast.custom).toHaveBeenCalledTimes(1)
    expect(toast.custom).toHaveBeenCalledWith(expect.any(Function))
  })
})

describe('AppToaster', () => {
  it('debería montarse sin lanzar errores', () => {
    // Given/When: se renderiza el wrapper de configuración de react-hot-toast
    // Then: no lanza ninguna excepción durante el render
    expect(() => render(<AppToaster />)).not.toThrow()
  })
})
