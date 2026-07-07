import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import HomeWelcome from './HomeWelcome'

/**
 * SpecUI.md §8: Home se simplifica al saludo (con el nombre del usuario
 * autenticado, cuando lo hay, vía `useAuth()`) + `Home.png` como elemento
 * gráfico principal. Sin `AuthProvider` envolviendo el árbol, `useAuth()`
 * resuelve al valor por defecto (`user: null`, ver `AuthProvider.tsx`), por
 * lo que el saludo se muestra sin nombre.
 */
describe('HomeWelcome', () => {
  it('debería renderizar el saludo y la invitación a usar el menú cuando /home no tiene ninguna sub-ruta seleccionada (SpecLayout.md §6)', () => {
    // Given/When: se renderiza el placeholder de /home
    render(<HomeWelcome />)

    // Then: se muestra el saludo y la invitación a usar el menú
    expect(
      screen.getByRole('heading', { name: 'Bienvenido' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Selecciona una opción del menú para continuar.'),
    ).toBeInTheDocument()
  })

  it('debería no renderizar ningún `<img>` en el DOM — `Home.png` se aplica como capa de fondo vía CSS, no como imagen recortada (SpecUI.md §8, §2)', () => {
    // Given/When: se renderiza el placeholder de /home
    render(<HomeWelcome />)

    // Then: no hay ninguna imagen en el árbol accesible (Home.png vive en
    // `.home-welcome::before`, fuera del DOM renderizado por React)
    expect(screen.queryAllByRole('img')).toHaveLength(0)
    expect(screen.queryAllByRole('presentation', { hidden: true })).toHaveLength(0)
  })
})
