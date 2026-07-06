import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import HomeWelcome from './HomeWelcome'

describe('HomeWelcome', () => {
  it('debería renderizar el mensaje de bienvenida cuando /home no tiene ninguna sub-ruta seleccionada (SpecLayout.md §6)', () => {
    // Given/When: se renderiza el placeholder de /home
    render(<HomeWelcome />)

    // Then: se muestra el título y la invitación a usar el menú
    expect(
      screen.getByRole('heading', { name: 'Bienvenido a TicketFlow' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Selecciona una opción del menú para continuar.'),
    ).toBeInTheDocument()
  })
})
