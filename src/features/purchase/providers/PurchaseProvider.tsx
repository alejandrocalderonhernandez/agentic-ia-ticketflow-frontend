/**
 * Slice `purchase`, implementado como React Context — mismo patrón que
 * `src/app/providers/AuthProvider.tsx`, pero feature-scoped: solo lo
 * consumen los pasos del Purchase Flow, por lo que se monta únicamente
 * alrededor del stepper en `PurchasePage.tsx` (no en `src/app/App.tsx`).
 *
 * Campos implementados en TF-5 (SpecPurchase.md §1, Pasos 1-2 de la FSM):
 * `selectedEvent` (mutación de salida del Paso 1) y `contactDetails`
 * (mutación de salida del Paso 2).
 *
 * Campo agregado en TF-6 (SpecState.md §3, Paso 3 de la FSM):
 * `selectedSeat` (mutación de salida del Paso 3, mutado desde
 * `useSeatMap.ts` en cada cambio de la selección local del slice
 * `seatMap`, no al presionar Next — mismo criterio que `selectedEvent`).
 * `paymentResult` (Pasos 4-5) sigue fuera de alcance y no se agrega aquí.
 */
import { createContext, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Event } from '../../../api/endpoints/eventsApi'
import type { ContactDetails } from '../../../schemas/user.schema'

/**
 * Forma del asiento seleccionado, tal como la necesitará el resumen de
 * orden de los Pasos 4-5 (fuera de alcance de TF-6): identificador de
 * asiento, ubicación (`row`/`col`) y la zona ya resuelta (`seat.zone` <->
 * `zones[].id`, SpecSeatMap.md §3) con su nombre y precio.
 */
export interface SelectedSeat {
  seatId: string
  row: number
  col: number
  zoneId: string
  zoneName: string
  price: number
}

export interface PurchaseContextValue {
  selectedEvent: Event | null
  contactDetails: ContactDetails | null
  selectedSeat: SelectedSeat | null
  setSelectedEvent: (event: Event | null) => void
  setContactDetails: (contactDetails: ContactDetails | null) => void
  setSelectedSeat: (selectedSeat: SelectedSeat | null) => void
}

const defaultPurchaseContextValue: PurchaseContextValue = {
  selectedEvent: null,
  contactDetails: null,
  selectedSeat: null,
  setSelectedEvent: () => {},
  setContactDetails: () => {},
  setSelectedSeat: () => {},
}

const PurchaseContext = createContext<PurchaseContextValue>(
  defaultPurchaseContextValue,
)

interface PurchaseProviderProps {
  children: ReactNode
}

/**
 * Provee el slice `purchase` al stepper del Purchase Flow (Pasos 1-3 en
 * este ticket).
 */
export function PurchaseProvider({ children }: PurchaseProviderProps) {
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
  const [contactDetails, setContactDetails] = useState<ContactDetails | null>(
    null,
  )
  const [selectedSeat, setSelectedSeat] = useState<SelectedSeat | null>(null)

  const value = useMemo<PurchaseContextValue>(
    () => ({
      selectedEvent,
      contactDetails,
      selectedSeat,
      setSelectedEvent,
      setContactDetails,
      setSelectedSeat,
    }),
    [selectedEvent, contactDetails, selectedSeat],
  )

  return (
    <PurchaseContext.Provider value={value}>
      {children}
    </PurchaseContext.Provider>
  )
}

/**
 * Hook de acceso al slice `purchase`.
 */
export function usePurchase(): PurchaseContextValue {
  return useContext(PurchaseContext)
}
