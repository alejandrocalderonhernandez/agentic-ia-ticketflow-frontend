/**
 * Slice `bookings`, implementado como React Context feature-scoped — mismo
 * patrón que `src/features/purchase/providers/PurchaseProvider.tsx`:
 * `createContext` + `useState` + `useMemo`, sin Redux ni ninguna librería
 * externa.
 *
 * Campos fijados en Context.md §8.4 / SpecState.md §5: `filters`, `page`,
 * `limit`, `items`. Se agregan `total` y `totalPages` como extensión
 * explícita y autorizada del slice para esta implementación (TF-8 —
 * SpecBookings.md §3, SpecState.md §5.4, "pendiente de confirmar" ya
 * resuelto por el usuario del proyecto), necesarios para la barra de
 * paginación.
 *
 * El estado inicial de `filters`/`page`/`limit` se calcula de forma
 * perezosa a partir de `window.location.search` (`bookingsQueryParams.ts`)
 * para que, ante un enlace compartido con filtros ya en la URL
 * (SpecBookings.md §1, "la URL es la source of truth"), el primer render
 * de este slice ya refleje esos filtros — evita un primer `GET /bookings`
 * con valores por defecto seguido de inmediato por uno correcto.
 *
 * Este provider es un contenedor de estado "tonto": no contiene reglas de
 * negocio (debounce, reinicio de página, sincronización con la URL) — esas
 * viven en `useBookingsFilters.ts`, `useBookingsList.ts` y
 * `useCancelBooking.ts` (regla del proyecto: la UI y el slice no llevan
 * reglas de negocio).
 */
import { createContext, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Booking, BookingStatus } from '../../../api/endpoints/bookingsApi'
import {
  parseBookingsFilters,
  parseBookingsLimit,
  parseBookingsPage,
} from '../utils/bookingsQueryParams'

export interface BookingsFilters {
  eventName: string
  status: BookingStatus | ''
  dateFrom: string
  dateTo: string
}

export interface BookingsPaginationTotals {
  total: number
  totalPages: number
}

export interface BookingsContextValue {
  filters: BookingsFilters
  page: number
  limit: number
  items: Booking[]
  total: number
  totalPages: number
  setFilters: (filters: BookingsFilters) => void
  setPage: (page: number) => void
  setLimit: (limit: number) => void
  setItems: (items: Booking[]) => void
  setPagination: (pagination: BookingsPaginationTotals) => void
  /** Mutación puntual de un ítem (optimistic update tras cancelar — SpecBookings.md §5). */
  updateItem: (id: string, patch: Partial<Booking>) => void
}

export const DEFAULT_BOOKINGS_FILTERS: BookingsFilters = {
  eventName: '',
  status: '',
  dateFrom: '',
  dateTo: '',
}

const defaultBookingsContextValue: BookingsContextValue = {
  filters: DEFAULT_BOOKINGS_FILTERS,
  page: 1,
  limit: 10,
  items: [],
  total: 0,
  totalPages: 0,
  setFilters: () => {},
  setPage: () => {},
  setLimit: () => {},
  setItems: () => {},
  setPagination: () => {},
  updateItem: () => {},
}

const BookingsContext = createContext<BookingsContextValue>(
  defaultBookingsContextValue,
)

interface BookingsProviderProps {
  children: ReactNode
}

/**
 * Provee el slice `bookings` a la pantalla de My Bookings.
 */
export function BookingsProvider({ children }: BookingsProviderProps) {
  const [filters, setFilters] = useState<BookingsFilters>(() =>
    parseBookingsFilters(new URLSearchParams(window.location.search)),
  )
  const [page, setPage] = useState<number>(() =>
    parseBookingsPage(new URLSearchParams(window.location.search)),
  )
  const [limit, setLimit] = useState<number>(() =>
    parseBookingsLimit(new URLSearchParams(window.location.search)),
  )
  const [items, setItems] = useState<Booking[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)

  function setPagination(pagination: BookingsPaginationTotals) {
    setTotal(pagination.total)
    setTotalPages(pagination.totalPages)
  }

  function updateItem(id: string, patch: Partial<Booking>) {
    setItems((currentItems) =>
      currentItems.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }

  const value = useMemo<BookingsContextValue>(
    () => ({
      filters,
      page,
      limit,
      items,
      total,
      totalPages,
      setFilters,
      setPage,
      setLimit,
      setItems,
      setPagination,
      updateItem,
    }),
    [filters, page, limit, items, total, totalPages],
  )

  return (
    <BookingsContext.Provider value={value}>{children}</BookingsContext.Provider>
  )
}

/**
 * Hook de acceso al slice `bookings`.
 */
export function useBookings(): BookingsContextValue {
  return useContext(BookingsContext)
}
