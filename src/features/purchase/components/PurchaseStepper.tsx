/**
 * Stepper del Purchase Flow — implementa los Pasos 1-3
 * (SpecPurchase.md §1, TF-5; SpecSeatMap.md, TF-6). Los Pasos 4-5 (pago,
 * confirmación) son de otros tickets y no se implementan ni se
 * referencian aquí.
 *
 * Los tres pasos permanecen siempre montados y se alternan vía CSS (en
 * vez de un if/switch que desmonte al cambiar de paso) para satisfacer el
 * cache en memoria de `GET /events` del Paso 1 y de `GET /events/:id/seats`
 * del Paso 3: si el usuario avanza y vuelve, `EventSelector`/`SeatMapSelector`
 * nunca se desmontan, por lo que sus fetches no se repiten
 * (SpecPurchase.md §5).
 */
import { useState } from 'react'
import EventSelector from './EventSelector'
import ContactDetailsForm from './ContactDetailsForm'
import SeatMapSelector from './SeatMapSelector'
import { usePurchase } from '../providers/PurchaseProvider'
import './PurchaseStepper.css'

type PurchaseStep = 1 | 2 | 3

function PurchaseStepper() {
  const [currentStep, setCurrentStep] = useState<PurchaseStep>(1)
  const { selectedEvent, selectedSeat } = usePurchase()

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

  /**
   * Avance a Paso 3 (SpecPurchase.md §1): la mutación de `contactDetails`
   * y la validación de obligatoriedad ya ocurrieron en
   * `useContactDetailsForm` antes de invocar este callback.
   */
  function goToStep3() {
    setCurrentStep(3)
  }

  /** Navegación hacia atrás (SpecSeatMap.md): Paso 3 -> Paso 2. */
  function goToStep2FromStep3() {
    setCurrentStep(2)
  }

  /**
   * Guarda de salida del Paso 3 (SpecSeatMap.md §4.2, SpecState.md §4):
   * solo avanza si hay un asiento seleccionado. Doble guarda —el botón
   * Next de `SeatMapSelector` ya está deshabilitado sin selección—, mismo
   * patrón que la guarda del Paso 1 con `selectedEvent`.
   *
   * No hay Paso 4 (payment) en este ticket: `selectedSeat` ya quedó
   * mutado en el slice `purchase` desde `useSeatMap` en el momento de la
   * selección, dejando preparado el terreno para el Paso 4 (fuera de
   * alcance de TF-6).
   */
  function confirmSeatSelection() {
    if (!selectedSeat) {
      return
    }
    // Fuera de alcance de TF-6: no existe todavía un Paso 4 al que avanzar.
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
        <ContactDetailsForm onBack={goToStep1} onNext={goToStep3} />
      </div>

      <div
        className={
          currentStep === 3
            ? 'purchase-stepper-step'
            : 'purchase-stepper-step purchase-stepper-step-hidden'
        }
      >
        <SeatMapSelector onBack={goToStep2FromStep3} onNext={confirmSeatSelection} />
      </div>
    </div>
  )
}

export default PurchaseStepper
