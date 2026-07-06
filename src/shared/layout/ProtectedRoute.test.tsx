import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './ProtectedRoute'
import { hasToken } from '../../api/tokenStorage'

/**
 * hasToken() se mockea por completo (SpecLayout.md §4): el guard solo debe
 * consultar esta función, sin acoplarse a localStorage directamente en el
 * test.
 */
vi.mock('../../api/tokenStorage', () => ({
  hasToken: vi.fn(),
}))

function renderProtectedRoute() {
  return render(
    <MemoryRouter initialEntries={['/home']}>
      <Routes>
        <Route
          path="/home"
          element={
            <ProtectedRoute>
              <div>Contenido protegido</div>
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<div>Pantalla de login</div>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ProtectedRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('debería renderizar los children cuando hasToken() retorna true (sesión persistida)', () => {
    // Given: existe un token persistido (la sesión sigue activa al reabrir el navegador)
    ;(hasToken as Mock).mockReturnValue(true)

    // When: se renderiza una ruta protegida
    renderProtectedRoute()

    // Then: se renderiza el contenido protegido, sin redirección
    expect(screen.getByText('Contenido protegido')).toBeInTheDocument()
    expect(screen.queryByText('Pantalla de login')).not.toBeInTheDocument()
  })

  it('debería redirigir a /login cuando hasToken() retorna false (sin sesión)', () => {
    // Given: no existe ningún token persistido
    ;(hasToken as Mock).mockReturnValue(false)

    // When: se intenta renderizar una ruta protegida
    renderProtectedRoute()

    // Then: se redirige a /login y no se renderiza el contenido protegido
    expect(screen.getByText('Pantalla de login')).toBeInTheDocument()
    expect(screen.queryByText('Contenido protegido')).not.toBeInTheDocument()
  })
})
