import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import {
  useSeatMap,
  getSeatVisualStatus,
  getSeatZoneColor,
} from './useSeatMap'
import { getEventSeats } from '../../../api/endpoints/eventsApi'
import { usePurchase } from '../providers/PurchaseProvider'
import type {
  EventSeat,
  EventSeatsResponse,
  EventZone,
} from '../../../api/endpoints/eventsApi'

/**
 * getEventSeats (GET /events/:id/seats) y usePurchase se mockean por
 * completo: el hook nunca debe golpear el backend real ni depender del
 * Provider real durante el test (CLAUDE.md / SpecSeatMap.md §4).
 */
vi.mock('../../../api/endpoints/eventsApi', () => ({
  getEventSeats: vi.fn(),
}))

vi.mock('../providers/PurchaseProvider', () => ({
  usePurchase: vi.fn(),
}))

const mockZones: EventZone[] = [
  { id: 'zon-001', name: 'VIP', color: '#e94560', price: 150 },
  { id: 'zon-002', name: 'General', color: '#2ecc71', price: 80 },
]

const mockSeats: EventSeat[] = [
  { seatId: 'sea-001', row: 1, col: 1, zone: 'zon-001', status: 'available' },
  { seatId: 'sea-002', row: 1, col: 2, zone: 'zon-001', status: 'occupied' },
  { seatId: 'sea-003', row: 2, col: 1, zone: 'zon-002', status: 'available' },
]

const mockResponse: EventSeatsResponse = {
  eventId: 'evt-001',
  venueType: 'flat',
  zones: mockZones,
  seats: mockSeats,
}

describe('useSeatMap', () => {
  const setSelectedSeatMock = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    ;(usePurchase as Mock).mockReturnValue({
      selectedEvent: null,
      contactDetails: null,
      selectedSeat: null,
      setSelectedEvent: vi.fn(),
      setContactDetails: vi.fn(),
      setSelectedSeat: setSelectedSeatMock,
    })
  })

  describe('fetch al montar', () => {
    it('debería exponer isLoading true y estado vacío como estado inicial, antes de que resuelva la petición', () => {
      // Given: getEventSeats queda pendiente (nunca resuelve durante este test)
      ;(getEventSeats as Mock).mockReturnValue(new Promise(() => {}))

      // When: se monta el hook con un eventId válido
      const { result } = renderHook(() => useSeatMap('evt-001'))

      // Then: el estado inicial refleja la carga en curso
      expect(result.current.isLoading).toBe(true)
      expect(result.current.venueType).toBeNull()
      expect(result.current.zones).toEqual([])
      expect(result.current.seats).toEqual([])
      expect(result.current.selectedSeatId).toBeNull()
      expect(result.current.error).toBeNull()
    })

    it('debería llamar a getEventSeats con el eventId y poblar venueType/zones/seats cuando la petición resuelve', async () => {
      // Given: GET /events/:id/seats resuelve con el mapa completo (SpecSeatMap.md §1-3)
      ;(getEventSeats as Mock).mockResolvedValue(mockResponse)

      // When: se monta el hook
      const { result } = renderHook(() => useSeatMap('evt-001'))

      // Then: se invoca getEventSeats con el eventId, se puebla el estado e isLoading pasa a false
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      expect(getEventSeats).toHaveBeenCalledTimes(1)
      expect(getEventSeats).toHaveBeenCalledWith('evt-001')
      expect(result.current.venueType).toBe('flat')
      expect(result.current.zones).toEqual(mockZones)
      expect(result.current.seats).toEqual(mockSeats)
      expect(result.current.error).toBeNull()
    })

    it('debería exponer el mensaje de error fijo e isLoading false cuando GET /events/:id/seats falla', async () => {
      // Given: GET /events/:id/seats rechaza con un error de red inesperado
      ;(getEventSeats as Mock).mockRejectedValue(new Error('Network Error'))

      // When: se monta el hook
      const { result } = renderHook(() => useSeatMap('evt-001'))

      // Then: se expone el mensaje de error fijo, sin datos y sin loading
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      expect(result.current.error).toBe(
        'No se pudo cargar el mapa de asientos. Intenta nuevamente.',
      )
      expect(result.current.zones).toEqual([])
      expect(result.current.seats).toEqual([])
    })

    it('no debería llamar a getEventSeats y debería exponer isLoading false cuando eventId es null', () => {
      // Given/When: se monta el hook sin un evento seleccionado (eventId null)
      const { result } = renderHook(() => useSeatMap(null))

      // Then: no se dispara ningún fetch y isLoading pasa a false directamente
      expect(getEventSeats).not.toHaveBeenCalled()
      expect(result.current.isLoading).toBe(false)
      expect(result.current.venueType).toBeNull()
    })

    it('no debería actualizar el estado si el componente se desmonta antes de que la petición resuelva', async () => {
      // Given: getEventSeats se resuelve manualmente, después del desmontaje
      let resolveGetEventSeats: (value: EventSeatsResponse) => void = () => {}
      ;(getEventSeats as Mock).mockReturnValue(
        new Promise<EventSeatsResponse>((resolve) => {
          resolveGetEventSeats = resolve
        }),
      )

      // When: se monta y luego se desmonta el hook antes de que resuelva la promesa
      const { result, unmount } = renderHook(() => useSeatMap('evt-001'))
      unmount()
      resolveGetEventSeats(mockResponse)

      // Then: el estado nunca se actualiza porque el effect ya fue cancelado
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(result.current.isLoading).toBe(true)
      expect(result.current.zones).toEqual([])
      expect(result.current.seats).toEqual([])
    })

    it('no debería actualizar el estado de error si el componente se desmonta antes de que el fetch rechace', async () => {
      // Given: getEventSeats se rechaza manualmente, después del desmontaje
      let rejectGetEventSeats: (reason: Error) => void = () => {}
      ;(getEventSeats as Mock).mockReturnValue(
        new Promise<EventSeatsResponse>((_, reject) => {
          rejectGetEventSeats = reject
        }),
      )

      // When: se monta y luego se desmonta el hook antes de que rechace la promesa
      const { result, unmount } = renderHook(() => useSeatMap('evt-001'))
      unmount()
      rejectGetEventSeats(new Error('Network Error'))

      // Then: el estado de error nunca se actualiza porque el effect ya fue cancelado
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(result.current.isLoading).toBe(true)
      expect(result.current.error).toBeNull()
    })

    it('debería repetir el fetch cuando cambia el eventId', async () => {
      // Given: el hook ya montado con un eventId, con la petición resuelta
      ;(getEventSeats as Mock).mockResolvedValue(mockResponse)
      const { result, rerender } = renderHook(
        ({ eventId }: { eventId: string | null }) => useSeatMap(eventId),
        { initialProps: { eventId: 'evt-001' } },
      )
      await waitFor(() => {
        expect(result.current.isLoading).toBe(false)
      })
      expect(getEventSeats).toHaveBeenCalledTimes(1)

      // When: cambia el eventId
      rerender({ eventId: 'evt-002' })

      // Then: se repite el fetch con el nuevo eventId
      await waitFor(() => {
        expect(getEventSeats).toHaveBeenCalledTimes(2)
      })
      expect(getEventSeats).toHaveBeenLastCalledWith('evt-002')
    })
  })

  describe('resolveZone', () => {
    it('debería resolver la zona correspondiente cruzando seat.zone <-> zones[].id', async () => {
      // Given: el hook ya cargó zonas y asientos
      ;(getEventSeats as Mock).mockResolvedValue(mockResponse)
      const { result } = renderHook(() => useSeatMap('evt-001'))
      await waitFor(() => expect(result.current.isLoading).toBe(false))

      // When/Then: resolveZone cruza el id de zona correctamente
      expect(result.current.resolveZone('zon-001')).toEqual(mockZones[0])
      expect(result.current.resolveZone('zon-002')).toEqual(mockZones[1])
    })

    it('debería devolver undefined cuando el id de zona no existe', async () => {
      // Given: el hook ya cargó zonas y asientos
      ;(getEventSeats as Mock).mockResolvedValue(mockResponse)
      const { result } = renderHook(() => useSeatMap('evt-001'))
      await waitFor(() => expect(result.current.isLoading).toBe(false))

      // When/Then: un id inexistente no resuelve ninguna zona
      expect(result.current.resolveZone('zon-999')).toBeUndefined()
    })
  })

  describe('toggleSeat (SpecSeatMap.md §4.2)', () => {
    it('debería seleccionar un asiento available cuando no había ninguna selección previa', async () => {
      // Given: el hook ya cargó asientos, sin ninguna selección previa
      ;(getEventSeats as Mock).mockResolvedValue(mockResponse)
      const { result } = renderHook(() => useSeatMap('evt-001'))
      await waitFor(() => expect(result.current.isLoading).toBe(false))

      // When: se hace click en un asiento available
      act(() => {
        result.current.toggleSeat(mockSeats[0])
      })

      // Then: selectedSeatId queda seteado con el seatId elegido
      expect(result.current.selectedSeatId).toBe('sea-001')
    })

    it('debería mutar purchase.selectedSeat con el shape resuelto desde la zona al seleccionar un asiento', async () => {
      // Given: el hook ya cargó asientos, sin ninguna selección previa
      ;(getEventSeats as Mock).mockResolvedValue(mockResponse)
      const { result } = renderHook(() => useSeatMap('evt-001'))
      await waitFor(() => expect(result.current.isLoading).toBe(false))

      // When: se selecciona el asiento sea-001 (zona VIP)
      act(() => {
        result.current.toggleSeat(mockSeats[0])
      })

      // Then: se invoca setSelectedSeat con fila, columna, zona y precio resueltos
      await waitFor(() => {
        expect(setSelectedSeatMock).toHaveBeenCalledWith({
          seatId: 'sea-001',
          row: 1,
          col: 1,
          zoneId: 'zon-001',
          zoneName: 'VIP',
          price: 150,
        })
      })
    })

    it('debería deseleccionar el asiento cuando se hace click de nuevo sobre el ya seleccionado', async () => {
      // Given: un asiento ya seleccionado
      ;(getEventSeats as Mock).mockResolvedValue(mockResponse)
      const { result } = renderHook(() => useSeatMap('evt-001'))
      await waitFor(() => expect(result.current.isLoading).toBe(false))
      act(() => {
        result.current.toggleSeat(mockSeats[0])
      })
      expect(result.current.selectedSeatId).toBe('sea-001')

      // When: se hace click de nuevo sobre el mismo asiento
      act(() => {
        result.current.toggleSeat(mockSeats[0])
      })

      // Then: selectedSeatId vuelve a null y se limpia purchase.selectedSeat
      expect(result.current.selectedSeatId).toBeNull()
      await waitFor(() => {
        expect(setSelectedSeatMock).toHaveBeenLastCalledWith(null)
      })
    })

    it('debería reemplazar la selección al hacer click en otro asiento available con una selección previa', async () => {
      // Given: el asiento sea-001 ya está seleccionado
      ;(getEventSeats as Mock).mockResolvedValue(mockResponse)
      const { result } = renderHook(() => useSeatMap('evt-001'))
      await waitFor(() => expect(result.current.isLoading).toBe(false))
      act(() => {
        result.current.toggleSeat(mockSeats[0])
      })
      expect(result.current.selectedSeatId).toBe('sea-001')

      // When: se hace click en otro asiento available (sea-003, zona General)
      act(() => {
        result.current.toggleSeat(mockSeats[2])
      })

      // Then: selectedSeatId es un único valor, reemplaza la selección anterior
      expect(result.current.selectedSeatId).toBe('sea-003')
      await waitFor(() => {
        expect(setSelectedSeatMock).toHaveBeenLastCalledWith({
          seatId: 'sea-003',
          row: 2,
          col: 1,
          zoneId: 'zon-002',
          zoneName: 'General',
          price: 80,
        })
      })
    })

    it('no debería hacer nada al hacer click en un asiento occupied', async () => {
      // Given: el hook ya cargó asientos, con sea-002 occupied
      ;(getEventSeats as Mock).mockResolvedValue(mockResponse)
      const { result } = renderHook(() => useSeatMap('evt-001'))
      await waitFor(() => expect(result.current.isLoading).toBe(false))

      // When: se hace click en el asiento occupied
      act(() => {
        result.current.toggleSeat(mockSeats[1])
      })

      // Then: no hay selección y no se muta purchase.selectedSeat
      expect(result.current.selectedSeatId).toBeNull()
      expect(setSelectedSeatMock).not.toHaveBeenCalledWith(
        expect.objectContaining({ seatId: 'sea-002' }),
      )
    })

    it('debería limpiar purchase.selectedSeat cuando selectedSeatId ya no corresponde a ningún asiento de la lista actual (caso borde: seats se refresca sin ese asiento)', async () => {
      // Given: un asiento ya seleccionado sobre el eventId inicial
      ;(getEventSeats as Mock).mockResolvedValue(mockResponse)
      const { result, rerender } = renderHook(
        ({ eventId }: { eventId: string | null }) => useSeatMap(eventId),
        { initialProps: { eventId: 'evt-001' } },
      )
      await waitFor(() => expect(result.current.isLoading).toBe(false))
      act(() => {
        result.current.toggleSeat(mockSeats[0])
      })
      expect(result.current.selectedSeatId).toBe('sea-001')
      await waitFor(() => {
        expect(setSelectedSeatMock).toHaveBeenLastCalledWith(
          expect.objectContaining({ seatId: 'sea-001' }),
        )
      })

      // When: cambia el eventId y el nuevo fetch resuelve con asientos distintos
      // (sin el seatId que había quedado seleccionado localmente)
      const otherEventSeats = {
        ...mockResponse,
        seats: [
          { seatId: 'sea-101', row: 1, col: 1, zone: 'zon-001', status: 'available' as const },
        ],
      }
      ;(getEventSeats as Mock).mockResolvedValue(otherEventSeats)
      rerender({ eventId: 'evt-002' })

      // Then: la mutación del slice purchase se limpia porque el asiento ya no existe
      await waitFor(() => {
        expect(setSelectedSeatMock).toHaveBeenLastCalledWith(null)
      })
    })

    it('debería usar zoneName vacío y price 0 como fallback cuando la zona del asiento no se resuelve (caso borde de datos)', async () => {
      // Given: un asiento cuya zona no corresponde a ninguna de las conocidas
      const seatWithUnknownZone: EventSeat = {
        seatId: 'sea-009',
        row: 3,
        col: 3,
        zone: 'zon-999',
        status: 'available',
      }
      ;(getEventSeats as Mock).mockResolvedValue({
        ...mockResponse,
        seats: [...mockSeats, seatWithUnknownZone],
      })
      const { result } = renderHook(() => useSeatMap('evt-001'))
      await waitFor(() => expect(result.current.isLoading).toBe(false))

      // When: se selecciona el asiento con zona desconocida
      act(() => {
        result.current.toggleSeat(seatWithUnknownZone)
      })

      // Then: se aplica el fallback de zoneName '' y price 0
      await waitFor(() => {
        expect(setSelectedSeatMock).toHaveBeenLastCalledWith({
          seatId: 'sea-009',
          row: 3,
          col: 3,
          zoneId: 'zon-999',
          zoneName: '',
          price: 0,
        })
      })
    })
  })

  describe('funciones puras', () => {
    describe('getSeatVisualStatus', () => {
      it('debería devolver "occupied" cuando el asiento está ocupado en el servidor, sin importar la selección', () => {
        expect(getSeatVisualStatus(mockSeats[1], null)).toBe('occupied')
        expect(getSeatVisualStatus(mockSeats[1], 'sea-002')).toBe('occupied')
      })

      it('debería devolver "selected" cuando el asiento available coincide con selectedSeatId', () => {
        expect(getSeatVisualStatus(mockSeats[0], 'sea-001')).toBe('selected')
      })

      it('debería devolver "available" cuando el asiento available no coincide con selectedSeatId', () => {
        expect(getSeatVisualStatus(mockSeats[0], null)).toBe('available')
        expect(getSeatVisualStatus(mockSeats[0], 'sea-003')).toBe('available')
      })
    })

    describe('getSeatZoneColor', () => {
      it('debería devolver zone.color cuando el estado visual es "available"', () => {
        expect(getSeatZoneColor('available', mockZones[0])).toBe('#e94560')
      })

      it('debería devolver undefined cuando el estado visual es "occupied", aunque haya zona', () => {
        expect(getSeatZoneColor('occupied', mockZones[0])).toBeUndefined()
      })

      it('debería devolver undefined cuando el estado visual es "selected", aunque haya zona', () => {
        expect(getSeatZoneColor('selected', mockZones[0])).toBeUndefined()
      })

      it('debería devolver undefined cuando el estado visual es "available" pero la zona no se resolvió', () => {
        expect(getSeatZoneColor('available', undefined)).toBeUndefined()
      })
    })
  })
})
