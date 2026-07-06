/**
 * Pantalla de Purchase Flow (/buy).
 *
 * TF-5 implementa únicamente los Pasos 1-2 del stepper (Seleccionar
 * Evento, Tus Datos — SpecPurchase.md §1). Los Pasos 3-5 (asiento, pago,
 * confirmación) son de otros tickets. `PurchaseProvider` se monta aquí,
 * feature-scoped al stepper, en vez de en `src/app/App.tsx` (solo lo
 * consumen los pasos de este flujo).
 */
import { PurchaseProvider } from '../providers/PurchaseProvider'
import PurchaseStepper from './PurchaseStepper'

function PurchasePage() {
  return (
    <PurchaseProvider>
      <PurchaseStepper />
    </PurchaseProvider>
  )
}

export default PurchasePage
