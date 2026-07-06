/**
 * Hook del Paso 5 — Confirmation (SpecPurchase.md §1, §3, §6.3;
 * Context.md §5.4).
 *
 * Encapsula la única regla de negocio de este paso terminal: la
 * navegación de "View my tickets" (a `/bookings`, mismo patrón de
 * `useNavigate` que `useLogout.ts`) y el reinicio completo del slice
 * `purchase` al presionar "Buy another" (`resetPurchase()`, seguido del
 * callback `onBuyAnother` que provee `PurchaseStepper` para volver al
 * Paso 1). Los datos mostrados vienen directo de `paymentResult`
 * (respuesta ya guardada de `POST /bookings`) — sin fetch adicional.
 */
import { useNavigate } from 'react-router-dom'
import { usePurchase } from '../providers/PurchaseProvider'

interface UseConfirmationStepParams {
  /** Provisto por `PurchaseStepper`: vuelve al Paso 1 del stepper. */
  onBuyAnother: () => void
}

export function useConfirmationStep({ onBuyAnother }: UseConfirmationStepParams) {
  const navigate = useNavigate()
  const { paymentResult, resetPurchase } = usePurchase()

  /** "View my tickets" (Context.md §5.4, Paso 5). */
  function handleViewTickets() {
    navigate('/bookings')
  }

  /**
   * "Buy another" (SpecPurchase.md §1, §5.4 Paso 5): reinicia los 4
   * campos del slice `purchase` y vuelve al Paso 1 del stepper.
   */
  function handleBuyAnother() {
    resetPurchase()
    onBuyAnother()
  }

  return { paymentResult, handleViewTickets, handleBuyAnother }
}
