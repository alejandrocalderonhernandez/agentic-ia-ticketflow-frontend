/**
 * Slice `purchase`, implementado como React Context — mismo patrón que
 * `src/app/providers/AuthProvider.tsx`, pero feature-scoped: solo lo
 * consumen los pasos del Purchase Flow, por lo que se monta únicamente
 * alrededor del stepper en `PurchasePage.tsx` (no en `src/app/App.tsx`).
 *
 * Campos implementados en TF-5 (SpecPurchase.md §1, Pasos 1-2 de la FSM):
 * `selectedEvent` (mutación de salida del Paso 1) y `contactDetails`
 * (mutación de salida del Paso 2). Los campos `selectedSeat` y
 * `paymentResult` (Pasos 3-5) están fuera de alcance de este ticket y no
 * se agregan aquí.
 */
import { createContext, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Event } from '../../../api/endpoints/eventsApi'
import type { ContactDetails } from '../../../schemas/user.schema'

export interface PurchaseContextValue {
  selectedEvent: Event | null
  contactDetails: ContactDetails | null
  setSelectedEvent: (event: Event | null) => void
  setContactDetails: (contactDetails: ContactDetails | null) => void
}

const defaultPurchaseContextValue: PurchaseContextValue = {
  selectedEvent: null,
  contactDetails: null,
  setSelectedEvent: () => {},
  setContactDetails: () => {},
}

const PurchaseContext = createContext<PurchaseContextValue>(
  defaultPurchaseContextValue,
)

interface PurchaseProviderProps {
  children: ReactNode
}

/**
 * Provee el slice `purchase` al stepper del Purchase Flow (Pasos 1-2 en
 * este ticket).
 */
export function PurchaseProvider({ children }: PurchaseProviderProps) {
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
  const [contactDetails, setContactDetails] = useState<ContactDetails | null>(
    null,
  )

  const value = useMemo<PurchaseContextValue>(
    () => ({
      selectedEvent,
      contactDetails,
      setSelectedEvent,
      setContactDetails,
    }),
    [selectedEvent, contactDetails],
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
