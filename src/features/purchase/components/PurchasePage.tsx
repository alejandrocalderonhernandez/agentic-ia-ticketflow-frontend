/**
 * Pantalla de Purchase Flow (/buy).
 *
 * TF-5 implementa los Pasos 1-2 del stepper (Seleccionar Evento, Tus
 * Datos — SpecPurchase.md §1) y TF-6 agrega el Paso 3 (Seleccionar
 * Asiento — SpecSeatMap.md). Los Pasos 4-5 (pago, confirmación) son de
 * otros tickets. `PurchaseProvider` se monta aquí, feature-scoped al
 * stepper, en vez de en `src/app/App.tsx` (solo lo consumen los pasos de
 * este flujo).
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
