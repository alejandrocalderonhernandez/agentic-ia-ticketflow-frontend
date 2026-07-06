import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import HomePage from './HomePage'
import { useLogout } from '../../auth/hooks/useLogout'
import { useCurrentUserProfile } from '../hooks/useCurrentUserProfile'
import { useAuth } from '../../../app/providers/AuthProvider'
import type { CurrentUser } from '../../../api/endpoints/usersApi'

/**
 * HomePage es un componente contenedor que delega toda su lógica de negocio
 * en hooks ya cubiertos por sus propios tests (useLogout.test.tsx,
 * useCurrentUserProfile.test.ts, AuthProvider.test.tsx) y en NavShell,
 * probado por separado (NavShell.test.tsx). Aquí solo se verifica que
 * HomePage compone correctamente esas piezas — render básico, sin repetir
 * la lógica de negocio ya cubierta (SpecLayout.md §1).
 */
vi.mock('../../auth/hooks/useLogout', () => ({
  useLogout: vi.fn(),
}))

vi.mock('../hooks/useCurrentUserProfile', () => ({
  useCurrentUserProfile: vi.fn(),
}))

vi.mock('../../../app/providers/AuthProvider', () => ({
  useAuth: vi.fn(),
}))

const mockUser: CurrentUser = {
  id: 'usr-001',
  name: 'Sofía',
  lastname: 'Hernández',
  email: 'sofia.hernandez@ticketflow.com',
  phone: '+525511223344',
}

function renderHomePage({
  user = mockUser,
  initialEntry = '/buy',
}: { user?: CurrentUser | null; initialEntry?: string } = {}) {
  ;(useAuth as Mock).mockReturnValue({
    user,
    isAuthenticated: user !== null,
    setUser: vi.fn(),
    resetUser: vi.fn(),
  })

  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route element={<HomePage />}>
          <Route path="/buy" element={<div>Contenido de Buy tickets</div>} />
          <Route
            path="/bookings"
            element={<div>Contenido de My tickets</div>}
          />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('HomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ;(useCurrentUserProfile as Mock).mockReturnValue(undefined)
  })

  it('debería renderizar el NavShell con los nav items y el contenido de la sub-ruta activa vía Outlet', () => {
    // Given: useLogout con estado inicial, sin logout en curso
    ;(useLogout as Mock).mockReturnValue({
      handleLogout: vi.fn(),
      isLoggingOut: false,
    })

    // When: se renderiza HomePage navegando a /buy
    renderHomePage({ initialEntry: '/buy' })

    // Then: se muestran los nav items funcionales y el contenido de la sub-ruta actual
    expect(
      screen.getAllByRole('link', { name: /Buy tickets/i }).length,
    ).toBeGreaterThan(0)
    expect(
      screen.getAllByRole('link', { name: /My tickets/i }).length,
    ).toBeGreaterThan(0)
    expect(screen.getByText('Contenido de Buy tickets')).toBeInTheDocument()
  })

  it('debería mostrar el nombre y el email del usuario autenticado provisto por useAuth', () => {
    // Given: useAuth retorna un usuario ya poblado
    ;(useLogout as Mock).mockReturnValue({
      handleLogout: vi.fn(),
      isLoggingOut: false,
    })

    // When: se renderiza HomePage
    renderHomePage({ user: mockUser })

    // Then: nombre y email aparecen en la sección de perfil
    expect(
      screen.getAllByText(`${mockUser.name} ${mockUser.lastname}`).length,
    ).toBeGreaterThan(0)
    expect(screen.getAllByText(mockUser.email).length).toBeGreaterThan(0)
  })

  it('no debería mostrar la sección de datos de usuario cuando useAuth aún no tiene user (perfil sin resolver)', () => {
    // Given: useAuth todavía no tiene user poblado
    ;(useLogout as Mock).mockReturnValue({
      handleLogout: vi.fn(),
      isLoggingOut: false,
    })

    // When: se renderiza HomePage
    renderHomePage({ user: null })

    // Then: no aparece nombre ni email
    expect(
      screen.queryByText(`${mockUser.name} ${mockUser.lastname}`),
    ).not.toBeInTheDocument()
  })

  it('debería renderizar el botón "Logout" habilitado cuando no hay logout en curso', () => {
    // Given: useLogout retorna un estado inicial, sin logout en curso
    ;(useLogout as Mock).mockReturnValue({
      handleLogout: vi.fn(),
      isLoggingOut: false,
    })

    // When: se renderiza HomePage
    renderHomePage()

    // Then: el botón de Logout está visible y habilitado
    const buttons = screen.getAllByRole('button', { name: 'Logout' })
    expect(buttons.length).toBeGreaterThan(0)
    buttons.forEach((button) => expect(button).toBeEnabled())
  })

  it('debería invocar handleLogout al hacer click en el botón "Logout"', () => {
    // Given: useLogout retorna un handleLogout espiable
    const handleLogoutMock = vi.fn()
    ;(useLogout as Mock).mockReturnValue({
      handleLogout: handleLogoutMock,
      isLoggingOut: false,
    })
    renderHomePage()

    // When: el usuario hace click en el botón Logout (SpecLayout.md §2, sección inferior del sidebar)
    const [logoutButton] = screen.getAllByRole('button', { name: 'Logout' })
    fireEvent.click(logoutButton)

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
    const buttons = screen.getAllByRole('button', { name: 'Signing out...' })
    expect(buttons.length).toBeGreaterThan(0)
    buttons.forEach((button) => expect(button).toBeDisabled())
  })
})
