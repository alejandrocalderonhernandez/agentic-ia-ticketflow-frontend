/**
 * Stepper del Purchase Flow — implementa los 5 pasos completos
 * (SpecPurchase.md §1, TF-5; SpecSeatMap.md, TF-6; Payment/Confirmation,
 * TF-7).
 *
 * Los cinco pasos permanecen siempre montados y se alternan vía CSS (en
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
import PaymentForm from './PaymentForm'
import ConfirmationStep from './ConfirmationStep'
import { usePurchase } from '../providers/PurchaseProvider'
import './PurchaseStepper.css'

type PurchaseStep = 1 | 2 | 3 | 4 | 5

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

  /** Avance a Paso 4 (SpecPurchase.md §1): Paso 3 -> Paso 4. */
  function goToStep4FromStep3() {
    setCurrentStep(4)
  }

  /**
   * Guarda de salida del Paso 3 (SpecSeatMap.md §4.2, SpecState.md §4):
   * solo avanza si hay un asiento seleccionado. Doble guarda —el botón
   * Next de `SeatMapSelector` ya está deshabilitado sin selección—, mismo
   * patrón que la guarda del Paso 1 con `selectedEvent`.
   *
   * `selectedSeat` ya quedó mutado en el slice `purchase` desde
   * `useSeatMap` en el momento de la selección; al confirmar, se avanza
   * al Paso 4 (Payment, TF-7).
   */
  function confirmSeatSelection() {
    if (!selectedSeat) {
      return
    }
    goToStep4FromStep3()
  }

  /** Navegación hacia atrás (SpecPurchase.md §1): Paso 4 -> Paso 3. */
  function goToStep3FromStep4() {
    setCurrentStep(3)
  }

  /**
   * Avance a Paso 5 (SpecPurchase.md §1): invocado por `usePaymentForm`
   * únicamente tras `POST /bookings` (201) exitoso — `paymentResult` ya
   * quedó mutado en el slice antes de este callback, por lo que no hay
   * guarda adicional que revisar aquí (mismo criterio de "mutación antes
   * de la transición" que `selectedSeat`/`selectedEvent`).
   */
  function goToStep5() {
    setCurrentStep(5)
  }

  /**
   * "Buy another" (SpecPurchase.md §1, §5.4 Paso 5): el reinicio del
   * slice `purchase` ya ocurrió en `useConfirmationStep` antes de invocar
   * este callback — aquí solo se vuelve a mostrar el Paso 1. No hay
   * navegación hacia atrás posible desde el Paso 5 salvo por este botón.
   */
  function goToStep1FromStep5() {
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

      <div
        className={
          currentStep === 4
            ? 'purchase-stepper-step'
            : 'purchase-stepper-step purchase-stepper-step-hidden'
        }
      >
        <PaymentForm onBack={goToStep3FromStep4} onPaid={goToStep5} />
      </div>

      <div
        className={
          currentStep === 5
            ? 'purchase-stepper-step'
            : 'purchase-stepper-step purchase-stepper-step-hidden'
        }
      >
        <ConfirmationStep onBuyAnother={goToStep1FromStep5} />
      </div>
    </div>
  )
}

export default PurchaseStepper
