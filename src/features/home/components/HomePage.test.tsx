import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import HomePage from './HomePage'
import { useLogout } from '../../auth/hooks/useLogout'

/**
 * useLogout se mockea por completo (SpecAuth.md §3 / SpecLayout.md §2):
 * HomePage solo debe delegar en el hook, sin duplicar su lógica de negocio
 * (ya cubierta en useLogout.test.tsx).
 */
vi.mock('../../auth/hooks/useLogout', () => ({
  useLogout: vi.fn(),
}))

function renderHomePage() {
  return render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  )
}

describe('HomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('debería renderizar el botón "Logout" habilitado cuando no hay logout en curso', () => {
    // Given: useLogout retorna un estado inicial, sin logout en curso
    const handleLogoutMock = vi.fn()
    ;(useLogout as Mock).mockReturnValue({
      handleLogout: handleLogoutMock,
      isLoggingOut: false,
    })

    // When: se renderiza HomePage
    renderHomePage()

    // Then: el botón de Logout está visible, habilitado y con su texto por defecto
    const button = screen.getByRole('button', { name: 'Logout' })
    expect(button).toBeInTheDocument()
    expect(button).toBeEnabled()
  })

  it('debería invocar handleLogout al hacer click en el botón "Logout"', async () => {
    // Given: useLogout retorna un handleLogout espiable
    const handleLogoutMock = vi.fn()
    ;(useLogout as Mock).mockReturnValue({
      handleLogout: handleLogoutMock,
      isLoggingOut: false,
    })
    renderHomePage()

    // When: el usuario hace click en el botón Logout (SpecLayout.md §2, sección inferior del sidebar)
    fireEvent.click(screen.getByRole('button', { name: 'Logout' }))

    // Then: se invoca handleLogout expuesto por el hook
    expect(handleLogoutMock).toHaveBeenCalledTimes(1)
  })

  it('debería mostrar "Signing out..." y deshabilitar el botón mientras isLoggingOut es true', () => {
    // Given: useLogout indica que el logout está en curso
    ;(useLogout as Mock).mockReturnValue({
      handleLogout: vi.fn(),
      isLoggingOut: true,
    })

    // When: se renderiza HomePage
    renderHomePage()

    // Then: el botón refleja el estado de carga y queda deshabilitado
    const button = screen.getByRole('button', { name: 'Signing out...' })
    expect(button).toBeInTheDocument()
    expect(button).toBeDisabled()
  })
})
