import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import Footer from './Footer'

/**
 * Footer (FIX-2): componente de UI puro, sin lógica de negocio propia —
 * solo se verifica render básico (copyright + badges sociales
 * representativos, sin `href` ni funcionalidad real).
 */
describe('Footer', () => {
  it('debería renderizar el texto de copyright con el año actual', () => {
    // Given/When: se renderiza el Footer
    render(<Footer />)

    // Then: el texto de copyright incluye el año actual y el nombre del producto
    const currentYear = new Date().getFullYear()
    expect(
      screen.getByText(`© ${currentYear} TicketFlow. Todos los derechos reservados.`),
    ).toBeInTheDocument()
  })

  it('debería renderizar los 4 links sociales con su aria-label correspondiente (Facebook/Instagram/Twitter/LinkedIn)', () => {
    // Given/When: se renderiza el Footer
    render(<Footer />)

    // Then: los 4 badges sociales existen, identificados por su aria-label
    expect(screen.getByLabelText('Facebook')).toBeInTheDocument()
    expect(screen.getByLabelText('Instagram')).toBeInTheDocument()
    expect(screen.getByLabelText('Twitter / X')).toBeInTheDocument()
    expect(screen.getByLabelText('LinkedIn')).toBeInTheDocument()
  })

  it('no debería tener atributo href en ningún link social (puramente representativos, FIX-2)', () => {
    // Given/When: se renderiza el Footer
    render(<Footer />)

    // Then: ninguno de los 4 badges navega a ningún sitio
    ;['Facebook', 'Instagram', 'Twitter / X', 'LinkedIn'].forEach((label) => {
      expect(screen.getByLabelText(label)).not.toHaveAttribute('href')
    })
  })

  it('debería marcar los 4 links sociales con aria-disabled="true"', () => {
    // Given/When: se renderiza el Footer
    render(<Footer />)

    // Then: los 4 badges quedan marcados como no funcionales para lectores de pantalla
    ;['Facebook', 'Instagram', 'Twitter / X', 'LinkedIn'].forEach((label) => {
      expect(screen.getByLabelText(label)).toHaveAttribute('aria-disabled', 'true')
    })
  })
})
