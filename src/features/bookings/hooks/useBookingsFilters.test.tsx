import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { ReactNode } from 'react'
import { renderHook, act } from '@testing-library/react'
import { MemoryRouter, useNavigate, useSearchParams } from 'react-router-dom'
import { useBookingsFilters } from './useBookingsFilters'
import { BookingsProvider, useBookings } from '../providers/BookingsProvider'

function wrapperFor(initialEntries: string[]) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <MemoryRouter initialEntries={initialEntries}>
        <BookingsProvider>{children}</BookingsProvider>
      </MemoryRouter>
    )
  }
}

/**
 * Harness que combina el hook bajo prueba con `useSearchParams` (para leer
 * la URL resultante, fuente de verdad — SpecBookings.md §1) y con
 * `useBookings` (para inspeccionar el slice sincronizado).
 */
function useHarness() {
  const filters = useBookingsFilters()
  const [searchParams] = useSearchParams()
  const bookings = useBookings()
  const navigate = useNavigate()
  return { filters, searchParams, bookings, navigate }
}

describe('useBookingsFilters', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('sincronización URL -> slice', () => {
    it('debería sincronizar filters/page/limit del slice al montar, a partir de los query params vigentes (SpecBookings.md §1)', () => {
      // Given: la URL ya trae filtros, page y limit
      const wrapper = wrapperFor([
        '/bookings?eventName=Coldplay&status=confirmed&dateFrom=2026-01-01&dateTo=2026-01-31&page=2&limit=20',
      ])

      // When: se monta el hook
      const { result } = renderHook(() => useHarness(), { wrapper })

      // Then: el slice queda sincronizado con los query params
      expect(result.current.bookings.filters).toEqual({
        eventName: 'Coldplay',
        status: 'confirmed',
        dateFrom: '2026-01-01',
        dateTo: '2026-01-31',
      })
      expect(result.current.bookings.page).toBe(2)
      expect(result.current.bookings.limit).toBe(20)
      // Then: los drafts de los inputs no controlados reflejan también la URL
      expect(result.current.filters.eventNameDraft).toBe('Coldplay')
      expect(result.current.filters.dateFromDraft).toBe('2026-01-01')
      expect(result.current.filters.dateToDraft).toBe('2026-01-31')
    })

    it('debería resincronizar el slice cuando cambia el query string externamente (ej. navegación, botón atrás/adelante del navegador)', () => {
      // Given: el hook montado sin filtros
      const wrapper = wrapperFor(['/bookings'])
      const { result } = renderHook(() => useHarness(), { wrapper })
      expect(result.current.bookings.filters.eventName).toBe('')

      // When: cambia la URL sin pasar por los handlers del hook (ej. history.back/forward,
      // enlace compartido) — se simula navegando directamente con el router
      act(() => {
        result.current.navigate('/bookings?eventName=Coldplay&page=3')
      })

      // Then: el slice refleja los nuevos filtros de la URL
      expect(result.current.bookings.filters.eventName).toBe('Coldplay')
      expect(result.current.bookings.page).toBe(3)
    })
  })

  describe('handleEventNameChange (debounce de 300ms, SpecBookings.md §2)', () => {
    it('no debería actualizar la URL ni el slice antes de que pase el debounce', () => {
      // Given: el hook montado sin filtros
      const wrapper = wrapperFor(['/bookings'])
      const { result } = renderHook(() => useHarness(), { wrapper })

      // When: el usuario escribe en el buscador de evento
      act(() => {
        result.current.filters.handleEventNameChange('Coldplay')
      })

      // Then: el draft refleja el tecleo de inmediato, pero la URL/slice aún no cambian
      expect(result.current.filters.eventNameDraft).toBe('Coldplay')
      expect(result.current.searchParams.get('eventName')).toBeNull()
      expect(result.current.bookings.filters.eventName).toBe('')
    })

    it('debería actualizar la URL y el slice con el valor final tras 300ms sin nuevas pulsaciones', () => {
      // Given: el hook montado sin filtros
      const wrapper = wrapperFor(['/bookings'])
      const { result } = renderHook(() => useHarness(), { wrapper })

      // When: el usuario escribe en el buscador de evento y espera el debounce completo
      act(() => {
        result.current.filters.handleEventNameChange('Coldplay')
      })
      act(() => {
        vi.advanceTimersByTime(300)
      })

      // Then: la URL y el slice quedan actualizados con el valor final
      expect(result.current.searchParams.get('eventName')).toBe('Coldplay')
      expect(result.current.bookings.filters.eventName).toBe('Coldplay')
    })

    it('debería reiniciar el temporizador del debounce si el usuario sigue escribiendo antes de que se cumpla la pausa (SpecBookings.md §2)', () => {
      // Given: el hook montado sin filtros
      const wrapper = wrapperFor(['/bookings'])
      const { result } = renderHook(() => useHarness(), { wrapper })

      // When: el usuario escribe "C", espera 200ms (menos que el debounce) y sigue escribiendo "Co"
      act(() => {
        result.current.filters.handleEventNameChange('C')
      })
      act(() => {
        vi.advanceTimersByTime(200)
      })
      act(() => {
        result.current.filters.handleEventNameChange('Co')
      })

      // Then: a los 299ms desde la última pulsación, todavía no se dispara ninguna actualización
      act(() => {
        vi.advanceTimersByTime(299)
      })
      expect(result.current.searchParams.get('eventName')).toBeNull()

      // Then: al completarse el debounce desde la última pulsación, se dispara con el valor final
      act(() => {
        vi.advanceTimersByTime(1)
      })
      expect(result.current.searchParams.get('eventName')).toBe('Co')
    })

    it('debería reiniciar page a 1 cuando se confirma el cambio de eventName (SpecBookings.md §7)', () => {
      // Given: la URL ya está en la página 3
      const wrapper = wrapperFor(['/bookings?page=3'])
      const { result } = renderHook(() => useHarness(), { wrapper })
      expect(result.current.bookings.page).toBe(3)

      // When: el usuario escribe en el buscador de evento y se cumple el debounce
      act(() => {
        result.current.filters.handleEventNameChange('Coldplay')
      })
      act(() => {
        vi.advanceTimersByTime(300)
      })

      // Then: page vuelve a 1 en la URL y en el slice
      expect(result.current.searchParams.get('page')).toBe('1')
      expect(result.current.bookings.page).toBe(1)
    })
  })

  describe('handleStatusChange', () => {
    it('debería actualizar la URL y el slice de inmediato (sin debounce) al cambiar de status', () => {
      // Given: el hook montado sin filtros
      const wrapper = wrapperFor(['/bookings'])
      const { result } = renderHook(() => useHarness(), { wrapper })

      // When: el usuario elige un status
      act(() => {
        result.current.filters.handleStatusChange('confirmed')
      })

      // Then: se refleja de inmediato, sin esperar ningún debounce
      expect(result.current.searchParams.get('status')).toBe('confirmed')
      expect(result.current.bookings.filters.status).toBe('confirmed')
    })

    it('reinicia la página a 1 cuando cambia el filtro de estado (SpecBookings.md §7)', () => {
      // Given: la URL ya está en la página 4
      const wrapper = wrapperFor(['/bookings?page=4'])
      const { result } = renderHook(() => useHarness(), { wrapper })
      expect(result.current.bookings.page).toBe(4)

      // When: el usuario cambia el filtro de status
      act(() => {
        result.current.filters.handleStatusChange('pending')
      })

      // Then: page vuelve a 1
      expect(result.current.searchParams.get('page')).toBe('1')
      expect(result.current.bookings.page).toBe(1)
    })

    it('debería conservar el resto de filtros vigentes al cambiar únicamente el status', () => {
      // Given: eventName y fechas ya presentes en la URL
      const wrapper = wrapperFor([
        '/bookings?eventName=Coldplay&dateFrom=2026-01-01&dateTo=2026-01-31',
      ])
      const { result } = renderHook(() => useHarness(), { wrapper })

      // When: el usuario cambia únicamente el status
      act(() => {
        result.current.filters.handleStatusChange('cancelled')
      })

      // Then: eventName y fechas permanecen intactos, y status se agrega
      expect(result.current.searchParams.get('eventName')).toBe('Coldplay')
      expect(result.current.searchParams.get('dateFrom')).toBe('2026-01-01')
      expect(result.current.searchParams.get('dateTo')).toBe('2026-01-31')
      expect(result.current.searchParams.get('status')).toBe('cancelled')
    })

    it('debería eliminar el query param status de la URL al limpiar el filtro (status = "")', () => {
      // Given: status=confirmed ya en la URL
      const wrapper = wrapperFor(['/bookings?status=confirmed'])
      const { result } = renderHook(() => useHarness(), { wrapper })

      // When: el usuario limpia el filtro de status
      act(() => {
        result.current.filters.handleStatusChange('')
      })

      // Then: el query param se elimina de la URL y el slice queda vacío
      expect(result.current.searchParams.get('status')).toBeNull()
      expect(result.current.bookings.filters.status).toBe('')
    })
  })

  describe('commitDatesIfNotPartial / handleDateFromChange / handleDateToChange (SpecBookings.md §7)', () => {
    it('no debería disparar el filtro cuando solo dateFrom está completo (fecha parcial)', () => {
      // Given: el hook montado sin filtros
      const wrapper = wrapperFor(['/bookings'])
      const { result } = renderHook(() => useHarness(), { wrapper })

      // When: el usuario solo selecciona dateFrom
      act(() => {
        result.current.filters.handleDateFromChange('2026-01-01')
      })

      // Then: el draft se actualiza mostrando la selección, pero no se dispara el filtro en la URL/slice
      expect(result.current.filters.dateFromDraft).toBe('2026-01-01')
      expect(result.current.searchParams.get('dateFrom')).toBeNull()
      expect(result.current.bookings.filters.dateFrom).toBe('')
    })

    it('no debería disparar el filtro cuando solo dateTo está completo (fecha parcial)', () => {
      // Given: el hook montado sin filtros
      const wrapper = wrapperFor(['/bookings'])
      const { result } = renderHook(() => useHarness(), { wrapper })

      // When: el usuario solo selecciona dateTo
      act(() => {
        result.current.filters.handleDateToChange('2026-01-31')
      })

      // Then: no se dispara el filtro
      expect(result.current.filters.dateToDraft).toBe('2026-01-31')
      expect(result.current.searchParams.get('dateTo')).toBeNull()
      expect(result.current.bookings.filters.dateTo).toBe('')
    })

    it('debería disparar el filtro y reiniciar page a 1 cuando ambas fechas quedan completas (SpecBookings.md §7)', () => {
      // Given: la URL ya está en la página 2 y sin fechas
      const wrapper = wrapperFor(['/bookings?page=2'])
      const { result } = renderHook(() => useHarness(), { wrapper })

      // When: el usuario completa dateFrom y luego dateTo
      act(() => {
        result.current.filters.handleDateFromChange('2026-01-01')
      })
      act(() => {
        result.current.filters.handleDateToChange('2026-01-31')
      })

      // Then: ambas fechas quedan reflejadas en la URL/slice y page se reinicia a 1
      expect(result.current.searchParams.get('dateFrom')).toBe('2026-01-01')
      expect(result.current.searchParams.get('dateTo')).toBe('2026-01-31')
      expect(result.current.bookings.filters.dateFrom).toBe('2026-01-01')
      expect(result.current.bookings.filters.dateTo).toBe('2026-01-31')
      expect(result.current.searchParams.get('page')).toBe('1')
    })

    it('debería limpiar el rango de fechas y disparar el filtro cuando ambas fechas vuelven a quedar vacías', () => {
      // Given: un rango de fechas completo ya vigente en la URL
      const wrapper = wrapperFor([
        '/bookings?dateFrom=2026-01-01&dateTo=2026-01-31',
      ])
      const { result } = renderHook(() => useHarness(), { wrapper })
      expect(result.current.bookings.filters.dateFrom).toBe('2026-01-01')

      // When: el usuario limpia primero dateFrom (queda parcial, no dispara)
      act(() => {
        result.current.filters.handleDateFromChange('')
      })
      expect(result.current.searchParams.get('dateFrom')).toBe('2026-01-01')

      // When: y luego limpia dateTo (ambas quedan vacías)
      act(() => {
        result.current.filters.handleDateToChange('')
      })

      // Then: el rango se limpia por completo en la URL y en el slice
      expect(result.current.searchParams.get('dateFrom')).toBeNull()
      expect(result.current.searchParams.get('dateTo')).toBeNull()
      expect(result.current.bookings.filters.dateFrom).toBe('')
      expect(result.current.bookings.filters.dateTo).toBe('')
    })
  })

  describe('handlePageChange', () => {
    it('debería actualizar únicamente el query param page, sin reiniciarlo ni tocar el resto de filtros', () => {
      // Given: filtros ya vigentes en la URL, en la página 1
      const wrapper = wrapperFor(['/bookings?eventName=Coldplay&status=confirmed'])
      const { result } = renderHook(() => useHarness(), { wrapper })

      // When: el usuario cambia de página desde la barra de paginación
      act(() => {
        result.current.filters.handlePageChange(3)
      })

      // Then: page se actualiza a 3 y el resto de filtros permanece intacto
      expect(result.current.searchParams.get('page')).toBe('3')
      expect(result.current.searchParams.get('eventName')).toBe('Coldplay')
      expect(result.current.searchParams.get('status')).toBe('confirmed')
      expect(result.current.bookings.page).toBe(3)
    })
  })
})
