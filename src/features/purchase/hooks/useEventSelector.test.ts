import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useEventSelector } from './useEventSelector'
import { getEvents } from '../../../api/endpoints/eventsApi'
import type { Event, GetEventsResponse } from '../../../api/endpoints/eventsApi'

/**
 * getEvents (GET /events) se mockea por completo: el hook nunca debe golpear
 * el backend real durante el test (CLAUDE.md / SpecPurchase.md §1).
 */
vi.mock('../../../api/endpoints/eventsApi', () => ({
  getEvents: vi.fn(),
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

describe('useEventSelector', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('debería exponer isLoading true y events vacío como estado inicial, antes de que resuelva la petición', () => {
    // Given: getEvents queda pendiente (nunca resuelve durante este test)
    ;(getEvents as Mock).mockReturnValue(new Promise(() => {}))

    // When: se monta el hook
    const { result } = renderHook(() => useEventSelector())

    // Then: el estado inicial refleja la carga en curso
    expect(result.current.isLoading).toBe(true)
    expect(result.current.events).toEqual([])
    expect(result.current.error).toBeNull()
  })

  it('debería llamar a getEvents al montar y poblar events con la respuesta cuando la petición resuelve', async () => {
    // Given: GET /events resuelve con la lista completa de eventos (SpecPurchase.md §1)
    const responseData: GetEventsResponse = { data: mockEvents }
    ;(getEvents as Mock).mockResolvedValue(responseData)

    // When: se monta el hook
    const { result } = renderHook(() => useEventSelector())

    // Then: se invoca getEvents, se puebla events y isLoading pasa a false
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })
    expect(getEvents).toHaveBeenCalledTimes(1)
    expect(result.current.events).toEqual(mockEvents)
    expect(result.current.error).toBeNull()
  })

  it('debería exponer un mensaje de error, events vacío e isLoading false cuando GET /events falla (error de red)', async () => {
    // Given: GET /events rechaza con un error de red inesperado
    ;(getEvents as Mock).mockRejectedValue(new Error('Network Error'))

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
    // Given: getEvents se resuelve manualmente, después del desmontaje
    let resolveGetEvents: (value: GetEventsResponse) => void = () => {}
    ;(getEvents as Mock).mockReturnValue(
      new Promise<GetEventsResponse>((resolve) => {
        resolveGetEvents = resolve
      }),
    )

    // When: se monta y luego se desmonta el hook antes de que resuelva la promesa
    const { result, unmount } = renderHook(() => useEventSelector())
    unmount()
    resolveGetEvents({ data: mockEvents })

    // Then: el estado nunca se actualiza porque el effect ya fue cancelado
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(result.current.isLoading).toBe(true)
    expect(result.current.events).toEqual([])
  })
})
