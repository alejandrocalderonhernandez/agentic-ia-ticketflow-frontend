import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import EventsPagination from './EventsPagination'

/**
 * EventsPagination es un componente de UI puro (FIX-1): cambiar de página
 * delega en el `onPageChange` recibido por props — aquí solo se verifica
 * el renderizado y el wiring de clicks. Mismo patrón que
 * `src/features/bookings/components/BookingsPagination.test.tsx`.
 */
function renderPagination(
  overrides: Partial<Parameters<typeof EventsPagination>[0]> = {},
) {
  const onPageChange = vi.fn()
  const utils = render(
    <EventsPagination page={1} totalPages={3} onPageChange={onPageChange} {...overrides} />,
  )
  return { onPageChange, ...utils }
}

describe('EventsPagination', () => {
  it('no debería renderizar nada cuando totalPages es 1 o menos (una sola página de resultados)', () => {
    // Given/When: se renderiza con una sola página
    const { container } = renderPagination({ totalPages: 1 })

    // Then: no se renderiza la barra de paginación
    expect(container).toBeEmptyDOMElement()
  })

  it('debería renderizar un botón por cada número de página, con el actual marcado como activo', () => {
    // Given/When: se renderiza con 4 páginas totales, en la página 2 (20 eventos / 6 por página)
    renderPagination({ page: 2, totalPages: 4 })

    // Then: hay un botón por cada página, y el actual tiene aria-current="page"
    expect(screen.getByRole('button', { name: '1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: '3' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '4' })).toBeInTheDocument()
  })

  it('debería deshabilitar Previous en la primera página y Next en la última', () => {
    // Given/When: se renderiza en la página 1 de 3
    const { rerender } = renderPagination({ page: 1, totalPages: 3 })

    // Then: Previous está deshabilitado, Next habilitado
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()

    // When: se renderiza en la última página
    rerender(
      <EventsPagination page={3} totalPages={3} onPageChange={vi.fn()} />,
    )

    // Then: Next queda deshabilitado
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('debería invocar onPageChange con page - 1 al hacer click en Previous', () => {
    // Given: la paginación en la página 2
    const { onPageChange } = renderPagination({ page: 2, totalPages: 3 })

    // When: se hace click en Previous
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }))

    // Then: se invoca con la página anterior
    expect(onPageChange).toHaveBeenCalledWith(1)
  })

  it('debería invocar onPageChange con page + 1 al hacer click en Next', () => {
    // Given: la paginación en la página 2
    const { onPageChange } = renderPagination({ page: 2, totalPages: 3 })

    // When: se hace click en Next
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    // Then: se invoca con la página siguiente
    expect(onPageChange).toHaveBeenCalledWith(3)
  })

  it('debería invocar onPageChange con el número exacto al hacer click en un número de página', () => {
    // Given: la paginación con 3 páginas
    const { onPageChange } = renderPagination({ page: 1, totalPages: 3 })

    // When: se hace click en el número 3
    fireEvent.click(screen.getByRole('button', { name: '3' }))

    // Then: se invoca con esa página exacta
    expect(onPageChange).toHaveBeenCalledWith(3)
  })
})
