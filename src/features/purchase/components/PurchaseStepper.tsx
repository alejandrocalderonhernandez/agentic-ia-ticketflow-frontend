/**
 * Stepper del Purchase Flow — implementa únicamente los Pasos 1-2
 * (SpecPurchase.md §1, TF-5). Los Pasos 3-5 (asiento, pago, confirmación)
 * son de otros tickets y no se implementan ni se referencian aquí.
 *
 * Ambos pasos permanecen siempre montados y se alternan vía CSS (en vez
 * de un if/switch que desmonte al cambiar de paso) para satisfacer el
 * cache en memoria de `GET /events` del Paso 1: si el usuario avanza al
 * Paso 2 y vuelve, `EventSelector` nunca se desmontó, por lo que su fetch
 * (`useEventSelector`) no se repite (SpecPurchase.md §5).
 */
import { useState } from 'react'
import EventSelector from './EventSelector'
import ContactDetailsForm from './ContactDetailsForm'
import { usePurchase } from '../providers/PurchaseProvider'
import './PurchaseStepper.css'

type PurchaseStep = 1 | 2

function PurchaseStepper() {
  const [currentStep, setCurrentStep] = useState<PurchaseStep>(1)
  const { selectedEvent } = usePurchase()

  /**
   * Guarda de salida del Paso 1 (SpecPurchase.md §1): `selectedEvent`
   * distinto de nulo.
   */
  function goToStep2() {
    if (selectedEvent) {
      setCurrentStep(2)
    }
  }

  /** Navegación hacia atrás (SpecPurchase.md §1): Paso 2 -> Paso 1. */
  function goToStep1() {
    setCurrentStep(1)
  }

  return (
    <div className="purchase-stepper">
      <div
        className={
          currentStep === 1
            ? 'purchase-stepper-step'
            : 'purchase-stepper-step purchase-stepper-step-hidden'
        }
      >
        <EventSelector onNext={goToStep2} />
      </div>

      <div
        className={
          currentStep === 2
            ? 'purchase-stepper-step'
            : 'purchase-stepper-step purchase-stepper-step-hidden'
        }
      >
        {/* onNext queda fuera de alcance de TF-5: no hay Paso 3 que
            renderizar todavía; la mutación de `contactDetails` ya ocurrió
            en `useContactDetailsForm` antes de invocar este callback. */}
        <ContactDetailsForm onBack={goToStep1} onNext={() => {}} />
      </div>
    </div>
  )
}

export default PurchaseStepper
