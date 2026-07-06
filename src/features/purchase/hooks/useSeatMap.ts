/**
 * Hook de data-fetching y selección de asiento del Paso 3 — Seleccionar
 * Asiento (SpecSeatMap.md §1-4, §9).
 *
 * Llama a `GET /events/:id/seats` (`getEventSeats()`,
 * `src/api/endpoints/eventsApi.ts`) al montar (o cuando cambia el
 * `eventId`). El componente que consume este hook (`SeatMapSelector`) se
 * mantiene siempre montado durante la vida del stepper —ver
 * `PurchaseStepper.tsx`— por lo que este `useEffect` solo repite el fetch
 * si el evento seleccionado cambia, siguiendo el mismo criterio de
 * `useEventSelector.ts` (TF-5, SpecPurchase.md §5).
 *
 * El slice `seatMap` (`zones`, `seats`, `selectedSeatId` — SpecState.md
 * §4) vive como estado local de este hook, no como un Context nuevo:
 * solo lo consume el Paso 3, igual que `useEventSelector` mantiene
 * `events` en estado local.
 *
 * Regla de negocio de selección (SpecSeatMap.md §4.2, SpecState.md §4):
 * - Click en asiento `available` sin selección previa -> lo selecciona.
 * - Click en asiento `available` ya seleccionado -> lo deselecciona.
 * - Click en otro asiento `available` con una selección previa -> la
 *   reemplaza (`selectedSeatId` es un único valor, no un arreglo).
 * - Click en asiento `occupied` -> no-op (no es clickable).
 *
 * Cada cambio de `selectedSeatId` se refleja de inmediato en el slice
 * `purchase.selectedSeat` (cruce `seat.zone` <-> `zones[].id` resuelto
 * aquí, nunca en el componente de UI) — mismo criterio que
 * `EventSelector` muta `purchase.selectedEvent` en el momento del click,
 * no al presionar Next (SpecPurchase.md §1). Esto permite que la guarda
 * de salida del Paso 3 en `PurchaseStepper` revise `purchase.selectedSeat`
 * con el mismo patrón que la guarda del Paso 1 revisa `selectedEvent`.
 */
import { useEffect, useState } from 'react'
import { getEventSeats } from '../../../api/endpoints/eventsApi'
import type {
  EventSeat,
  EventZone,
  VenueType,
} from '../../../api/endpoints/eventsApi'
import { usePurchase } from '../providers/PurchaseProvider'
import type { SelectedSeat } from '../providers/PurchaseProvider'

const FETCH_ERROR_MESSAGE =
  'No se pudo cargar el mapa de asientos. Intenta nuevamente.'

export type SeatVisualStatus = 'available' | 'occupied' | 'selected'

/**
 * Deriva el estado visual de un asiento (SpecSeatMap.md §2) combinando el
 * estado de servidor (`seat.status`, solo `available | occupied`) con la
 * selección local (`selectedSeatId`) — un asiento seleccionado sigue
 * siendo `available` a nivel de servidor (SpecState.md §4.1).
 */
export function getSeatVisualStatus(
  seat: EventSeat,
  selectedSeatId: string | null,
): SeatVisualStatus {
  if (seat.status === 'occupied') {
    return 'occupied'
  }
  return seat.seatId === selectedSeatId ? 'selected' : 'available'
}

/**
 * Color de relleno de un asiento `available` según el color de su zona
 * (`zones[].color` — VIP/Premium/General, SpecSeatMap.md §3), para que el
 * mapa comunique la zona de cada asiento además de su estado. `occupied` y
 * `selected` mantienen prioridad visual sobre el color de zona (siguen
 * usando los colores de estado fijos de SpecSeatMap.md §2, vía CSS) —
 * combinar ambos sistemas de color, no reemplazar uno por el otro.
 */
export function getSeatZoneColor(
  visualStatus: SeatVisualStatus,
  zone: EventZone | undefined,
): string | undefined {
  return visualStatus === 'available' ? zone?.color : undefined
}

interface UseSeatMapResult {
  venueType: VenueType | null
  zones: EventZone[]
  seats: EventSeat[]
  selectedSeatId: string | null
  isLoading: boolean
  error: string | null
  /** Cruce seat.zone <-> zones[].id (SpecSeatMap.md §3). */
  resolveZone: (zoneId: string) => EventZone | undefined
  /** Toggle de selección de asiento (SpecSeatMap.md §4.2). */
  toggleSeat: (seat: EventSeat) => void
}

export function useSeatMap(eventId: string | null): UseSeatMapResult {
  const { setSelectedSeat } = usePurchase()

  const [venueType, setVenueType] = useState<VenueType | null>(null)
  const [zones, setZones] = useState<EventZone[]>([])
  const [seats, setSeats] = useState<EventSeat[]>([])
  const [selectedSeatId, setSelectedSeatId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let isCancelled = false

    if (!eventId) {
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setError(null)

    async function fetchSeats() {
      try {
        const response = await getEventSeats(eventId as string)
        if (!isCancelled) {
          setVenueType(response.venueType)
          setZones(response.zones)
          setSeats(response.seats)
        }
      } catch {
        if (!isCancelled) {
          setError(FETCH_ERROR_MESSAGE)
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false)
        }
      }
    }

    fetchSeats()

    return () => {
      isCancelled = true
    }
  }, [eventId])

  function resolveZone(zoneId: string): EventZone | undefined {
    return zones.find((zone) => zone.id === zoneId)
  }

  function toggleSeat(seat: EventSeat) {
    if (seat.status !== 'available') {
      // Asiento occupied: no clickable, sin transición posible
      // (SpecSeatMap.md §4.2).
      return
    }

    setSelectedSeatId((current) => (current === seat.seatId ? null : seat.seatId))
  }

  // Mutación del slice `purchase.selectedSeat` (SpecState.md §3, §4.2) en
  // cada cambio de la selección local — nunca en el componente de UI.
  useEffect(() => {
    if (!selectedSeatId) {
      setSelectedSeat(null)
      return
    }

    const seat = seats.find((candidate) => candidate.seatId === selectedSeatId)
    if (!seat) {
      setSelectedSeat(null)
      return
    }

    const zone = zones.find((candidate) => candidate.id === seat.zone)

    const nextSelectedSeat: SelectedSeat = {
      seatId: seat.seatId,
      row: seat.row,
      col: seat.col,
      zoneId: seat.zone,
      zoneName: zone?.name ?? '',
      price: zone?.price ?? 0,
    }

    setSelectedSeat(nextSelectedSeat)
  }, [selectedSeatId, seats, zones, setSelectedSeat])

  return {
    venueType,
    zones,
    seats,
    selectedSeatId,
    isLoading,
    error,
    resolveZone,
    toggleSeat,
  }
}
