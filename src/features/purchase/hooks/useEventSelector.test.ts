import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useEventSelector } from './useEventSelector'
import { getEventsPaginated } from '../../../api/endpoints/eventsApi'
import type { Event, GetEventsPaginatedResponse } from '../../../api/endpoints/eventsApi'

/**
 * getEventsPaginated (GET /events/paginated, FIX-1) se mockea por completo:
 * el hook nunca debe golpear el backend real durante el test
 * (CLAUDE.md / SpecPurchase.md §1).
 */
vi.mock('../../../api/endpoints/eventsApi', () => ({
  getEventsPaginated: vi.fn(),
}))

const mockEvents: Event[] = [
  {
    id: 'evt-001',
    venueId: 'ven-001',
    name: 'Bad Liebre',
    date: '2025-02-15',
    time: '21:00',
    location: 'Ciudad de México, México',
    imageUrl: 'https://example.com/bad-liebre.png',
    basePrice: 150,
    currency: 'USD',
  },
  {
    id: 'evt-002',
    venueId: 'ven-002',
    name: 'Coldplay',
    date: '2025-03-20',
    time: '20:00',
    location: 'Bogotá, Colombia',
    imageUrl: 'https://example.com/coldplay.png',
    basePrice: 300,
    currency: 'USD',
  },
]

function paginatedResponse(
  overrides: Partial<GetEventsPaginatedResponse['pagination']> = {},
): GetEventsPaginatedResponse {
  return {
    data: mockEvents,
    pagination: { page: 1, limit: 6, total: 2, totalPages: 1, ...overrides },
  }
}

describe('useEventSelector', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('debería exponer isLoading true y events vacío como estado inicial, antes de que resuelva la petición', () => {
    // Given: getEventsPaginated queda pendiente (nunca resuelve durante este test)
    ;(getEventsPaginated as Mock).mockReturnValue(new Promise(() => {}))

    // When: se monta el hook
    const { result } = renderHook(() => useEventSelector())

    // Then: el estado inicial refleja la carga en curso, en la página 1
    expect(result.current.isLoading).toBe(true)
    expect(result.current.events).toEqual([])
    expect(result.current.error).toBeNull()
    expect(result.current.page).toBe(1)
  })

  it('debería llamar a getEventsPaginated con page 1 y limit 6 al montar, y poblar events/totalPages con la respuesta', async () => {
    // Given: GET /events/paginated resuelve con la primera página (FIX-1: 6 por página)
    ;(getEventsPaginated as Mock).mockResolvedValue(paginatedResponse({ totalPages: 3 }))

    // When: se monta el hook
    const { result } = renderHook(() => useEventSelector())

    // Then: se invoca con page/limit correctos, se puebla events/totalPages e isLoading pasa a false
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    expect(getEventsPaginated).toHaveBeenCalledTimes(1)
    expect(getEventsPaginated).toHaveBeenCalledWith({ page: 1, limit: 6 })
    expect(result.current.events).toEqual(mockEvents)
    expect(result.current.totalPages).toBe(3)
    expect(result.current.error).toBeNull()
  })

  it('debería exponer un mensaje de error, events vacío e isLoading false cuando GET /events/paginated falla (error de red)', async () => {
    // Given: GET /events/paginated rechaza con un error de red inesperado
    ;(getEventsPaginated as Mock).mockRejectedValue(new Error('Network Error'))

    // When: se monta el hook
    const { result } = renderHook(() => useEventSelector())

    // Then: se expone el mensaje de error fijo, sin eventos y sin loading
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    expect(result.current.error).toBe(
      'No se pudieron cargar los eventos. Intenta nuevamente.',
    )
    expect(result.current.events).toEqual([])
  })

  it('no debería actualizar el estado si el componente se desmonta antes de que la petición resuelva', async () => {
    // Given: getEventsPaginated se resuelve manualmente, después del desmontaje
    let resolveGetEventsPaginated: (value: GetEventsPaginatedResponse) => void = () => {}
    ;(getEventsPaginated as Mock).mockReturnValue(
      new Promise<GetEventsPaginatedResponse>((resolve) => {
        resolveGetEventsPaginated = resolve
      }),
    )

    // When: se monta y luego se desmonta el hook antes de que resuelva la promesa
    const { result, unmount } = renderHook(() => useEventSelector())
    unmount()
    resolveGetEventsPaginated(paginatedResponse())

    // Then: el estado nunca se actualiza porque el effect ya fue cancelado
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(result.current.isLoading).toBe(true)
    expect(result.current.events).toEqual([])
  })

  it('debería volver a llamar a getEventsPaginated con la nueva página cuando se invoca setPage (FIX-1)', async () => {
    // Given: la página 1 ya cargó
    ;(getEventsPaginated as Mock).mockResolvedValue(paginatedResponse({ totalPages: 3 }))
    const { result } = renderHook(() => useEventSelector())
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    // When: se cambia a la página 2
    ;(getEventsPaginated as Mock).mockResolvedValue(
      paginatedResponse({ page: 2, totalPages: 3 }),
    )
    act(() => {
      result.current.setPage(2)
    })

    // Then: se dispara un nuevo fetch con page: 2, manteniendo el mismo limit
    await waitFor(() => {
      expect(result.current.page).toBe(2)
    })
    expect(getEventsPaginated).toHaveBeenCalledTimes(2)
    expect(getEventsPaginated).toHaveBeenLastCalledWith({ page: 2, limit: 6 })
  })
})
