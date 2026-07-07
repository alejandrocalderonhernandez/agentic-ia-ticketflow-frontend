import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import NavShell from './NavShell'
import type { NavItem } from './NavShell'
import type { CurrentUser } from '../../api/endpoints/usersApi'

/**
 * `NavItem.icon` pasó de `string` (emoji) a `LucideIcon` (FIX-2) — se usa un
 * componente funcional simple como stand-in de un ícono real de
 * `lucide-react`, ya que NavShell solo lo renderiza como componente. Se
 * castea a `NavItem['icon']` porque `LucideIcon` es, en realidad, un
 * `ForwardRefExoticComponent` — un detalle de tipado de la librería que no
 * afecta el render en jsdom.
 */
function MockIcon() {
  return <svg data-testid="mock-icon" aria-hidden="true" />
}

const MockIconAsLucideIcon = MockIcon as unknown as NavItem['icon']

const NAV_ITEMS: NavItem[] = [
  { id: '/buy', label: 'Buy tickets', icon: MockIconAsLucideIcon, to: '/buy' },
  { id: '/bookings', label: 'My tickets', icon: MockIconAsLucideIcon, to: '/bookings' },
  { id: 'explore', label: 'Explore', icon: MockIconAsLucideIcon, disabled: true, badge: 'Soon' },
  {
    id: 'favorites',
    label: 'Favorites',
    icon: MockIconAsLucideIcon,
    disabled: true,
    badge: 'Soon',
  },
]

const mockUser: CurrentUser = {
  id: 'usr-001',
  name: 'Sofía',
  lastname: 'Hernández',
  email: 'sofia.hernandez@ticketflow.com',
  phone: '+525511223344',
}

function renderNavShell({
  activeId = null,
  user = mockUser,
  onLogout = vi.fn(),
  isLoggingOut = false,
}: {
  activeId?: string | null
  user?: CurrentUser | null
  onLogout?: () => void
  isLoggingOut?: boolean
} = {}) {
  render(
    <MemoryRouter>
      <NavShell
        navItems={NAV_ITEMS}
        activeId={activeId}
        user={user}
        onLogout={onLogout}
        isLoggingOut={isLoggingOut}
      >
        <div>Contenido de la sub-ruta</div>
      </NavShell>
    </MemoryRouter>,
  )

  return { onLogout }
}

describe('NavShell', () => {
  it('debería renderizar "Buy tickets" y "My tickets" como links navegables con su href correcto (SpecLayout.md §2)', () => {
    // Given/When: se renderiza NavShell con los nav items funcionales
    renderNavShell()

    // Then: ambos aparecen como links con el href esperado (sidebar + bottom nav)
    const buyLinks = screen.getAllByRole('link', { name: /Buy tickets/i })
    const bookingsLinks = screen.getAllByRole('link', {
      name: /My tickets/i,
    })
    expect(buyLinks).toHaveLength(2)
    expect(bookingsLinks).toHaveLength(2)
    buyLinks.forEach((link) => expect(link).toHaveAttribute('href', '/buy'))
    bookingsLinks.forEach((link) =>
      expect(link).toHaveAttribute('href', '/bookings'),
    )
  })

  it('debería resaltar el item activo con aria-current="page" cuando activeId coincide con su id', () => {
    // Given/When: activeId coincide con "/buy"
    renderNavShell({ activeId: '/buy' })

    // Then: los links de "Buy tickets" quedan marcados como página actual
    const buyLinks = screen.getAllByRole('link', { name: /Buy tickets/i })
    buyLinks.forEach((link) =>
      expect(link).toHaveAttribute('aria-current', 'page'),
    )

    // Y "My tickets" no queda resaltado
    const bookingsLinks = screen.getAllByRole('link', {
      name: /My tickets/i,
    })
    bookingsLinks.forEach((link) =>
      expect(link).not.toHaveAttribute('aria-current'),
    )
  })

  it('no debería resaltar ningún item cuando activeId es null', () => {
    // Given/When: activeId es null (ej. ruta /home sin sub-ruta seleccionada)
    renderNavShell({ activeId: null })

    // Then: ningún link tiene aria-current
    const links = screen.getAllByRole('link')
    links.forEach((link) => expect(link).not.toHaveAttribute('aria-current'))
  })

  it('debería renderizar "Explore" y "Favorites" como deshabilitados, sin ser links, con aria-disabled y badge "Soon" (SpecLayout.md §2)', () => {
    // Given/When: se renderiza NavShell con los items deshabilitados
    renderNavShell()

    // Then: no existen links para Explore/Favorites
    expect(
      screen.queryByRole('link', { name: /Explore/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: /Favorites/i }),
    ).not.toBeInTheDocument()

    // Y se muestran marcados como deshabilitados, con su badge "Soon"
    const exploreItems = screen.getAllByText('Explore')
    const favoritesItems = screen.getAllByText('Favorites')
    expect(exploreItems).toHaveLength(2)
    expect(favoritesItems).toHaveLength(2)

    const soonBadges = screen.getAllByText('Soon')
    expect(soonBadges).toHaveLength(4) // 2 items x (sidebar + bottom nav)

    exploreItems.forEach((item) =>
      expect(item.closest('[aria-disabled="true"]')).not.toBeNull(),
    )
  })

  it('debería mostrar el nombre completo y el email del usuario cuando user no es null', () => {
    // Given/When: se renderiza NavShell con un usuario autenticado
    renderNavShell({ user: mockUser })

    // Then: nombre y email aparecen en la sección de perfil (sidebar + topbar)
    expect(
      screen.getAllByText(`${mockUser.name} ${mockUser.lastname}`),
    ).toHaveLength(2)
    expect(screen.getAllByText(mockUser.email)).toHaveLength(2)
  })

  it('no debería mostrar la sección de datos del usuario cuando user es null', () => {
    // Given/When: se renderiza NavShell sin usuario (perfil aún no resuelto)
    renderNavShell({ user: null })

    // Then: no aparece nombre ni email en la UI
    expect(
      screen.queryByText(`${mockUser.name} ${mockUser.lastname}`),
    ).not.toBeInTheDocument()
    expect(screen.queryByText(mockUser.email)).not.toBeInTheDocument()
  })

  it('debería invocar onLogout al hacer click en el botón "Logout"', async () => {
    // Given: NavShell renderizado con logout habilitado
    const { onLogout } = renderNavShell({ isLoggingOut: false })

    // When: el usuario hace click en el botón de logout (sidebar)
    const [logoutButton] = screen.getAllByRole('button', { name: 'Logout' })
    fireEvent.click(logoutButton)

    // Then: se invoca el callback recibido por props
    expect(onLogout).toHaveBeenCalledTimes(1)
  })

  it('debería mostrar "Signing out..." y deshabilitar el botón de logout cuando isLoggingOut es true', () => {
    // Given/When: isLoggingOut es true
    renderNavShell({ isLoggingOut: true })

    // Then: el botón queda deshabilitado con el texto de carga (sidebar + topbar)
    const buttons = screen.getAllByRole('button', { name: 'Signing out...' })
    expect(buttons).toHaveLength(2)
    buttons.forEach((button) => expect(button).toBeDisabled())
  })

  it('debería renderizar el contenido recibido por children dentro del área principal', () => {
    // Given/When: se renderiza NavShell con contenido hijo
    renderNavShell()

    // Then: el contenido de la sub-ruta se muestra
    expect(screen.getByText('Contenido de la sub-ruta')).toBeInTheDocument()
  })
})
