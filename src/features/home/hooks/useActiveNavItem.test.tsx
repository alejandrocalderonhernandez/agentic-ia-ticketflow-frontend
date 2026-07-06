import { describe, it, expect } from 'vitest'
import type { ReactNode } from 'react'
import { renderHook } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { useActiveNavItem } from './useActiveNavItem'

function wrapperFor(initialPath: string) {
  return function wrapper({ children }: { children: ReactNode }) {
    return (
      <MemoryRouter initialEntries={[initialPath]}>{children}</MemoryRouter>
    )
  }
}

describe('useActiveNavItem', () => {
  it('debería retornar "/buy" cuando la ruta actual es /buy (SpecLayout.md §2.1)', () => {
    // Given/When: la ruta actual del navegador es /buy
    const { result } = renderHook(() => useActiveNavItem(), {
      wrapper: wrapperFor('/buy'),
    })

    // Then: el nav item activo es /buy
    expect(result.current).toBe('/buy')
  })

  it('debería retornar "/bookings" cuando la ruta actual es /bookings (SpecLayout.md §2.1)', () => {
    // Given/When: la ruta actual del navegador es /bookings
    const { result } = renderHook(() => useActiveNavItem(), {
      wrapper: wrapperFor('/bookings'),
    })

    // Then: el nav item activo es /bookings
    expect(result.current).toBe('/bookings')
  })

  it('debería retornar null cuando la ruta actual es /home (no navegable en el sidebar)', () => {
    // Given/When: la ruta actual del navegador es /home
    const { result } = renderHook(() => useActiveNavItem(), {
      wrapper: wrapperFor('/home'),
    })

    // Then: ningún nav item se resalta
    expect(result.current).toBeNull()
  })

  it('debería retornar null cuando la ruta actual es /login', () => {
    // Given/When: la ruta actual del navegador es /login
    const { result } = renderHook(() => useActiveNavItem(), {
      wrapper: wrapperFor('/login'),
    })

    // Then: ningún nav item se resalta
    expect(result.current).toBeNull()
  })

  it('debería retornar null para cualquier otra ruta desconocida', () => {
    // Given/When: la ruta actual no corresponde a ningún nav item conocido
    const { result } = renderHook(() => useActiveNavItem(), {
      wrapper: wrapperFor('/some/unknown/route'),
    })

    // Then: ningún nav item se resalta
    expect(result.current).toBeNull()
  })
})
