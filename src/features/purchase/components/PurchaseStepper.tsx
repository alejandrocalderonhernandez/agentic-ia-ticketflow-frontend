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

/**
 * Header visual del stepper — paso actual + progreso animado (SpecUI.md
 * §11: "Progreso del stepper... nunca salta de golpe"). Puramente
 * presentacional: solo lee `currentStep`, ya provisto por este mismo
 * componente — no agrega ningún dato ni regla de negocio nueva.
 */
const STEP_LABELS = ['Evento', 'Tus datos', 'Asiento', 'Pago', 'Confirmación']

function StepperHeader({ currentStep }: { currentStep: PurchaseStep }) {
  const progressPercent = ((currentStep - 1) / (STEP_LABELS.length - 1)) * 100

  return (
    <div className="purchase-stepper-header">
      <div className="purchase-stepper-progress-track">
        <div
          className="purchase-stepper-progress-fill"
          style={{ width: `${progressPercent}%` }}
        />
      </div>
      <ol className="purchase-stepper-steps">
        {STEP_LABELS.map((label, index) => {
          const stepNumber = index + 1
          const status =
            stepNumber < currentStep
              ? 'done'
              : stepNumber === currentStep
                ? 'active'
                : 'upcoming'

          return (
            <li
              key={label}
              className={`purchase-stepper-step-indicator purchase-stepper-step-indicator-${status}`}
              data-testid={`purchase-stepper-step-${stepNumber}`}
            >
              <span className="purchase-stepper-step-number">{stepNumber}</span>
              <span className="purchase-stepper-step-label">{label}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function PurchaseStepper() {
  const [currentStep, setCurrentStep] = useState<PurchaseStep>(1)
  /**
   * Dirección de la transición entre pasos (SpecUI.md §11): solo afecta la
   * animación de entrada del paso visible — no es estado de negocio, no se
   * lee en ningún otro lado del flujo.
   */
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward')
  const { selectedEvent, selectedSeat } = usePurchase()

  function goToStepWithDirection(step: PurchaseStep, dir: 'forward' | 'backward') {
    setDirection(dir)
    setCurrentStep(step)
  }

  /**
   * Guarda de salida del Paso 1 (SpecPurchase.md §1): `selectedEvent`
   * distinto de nulo.
   */
  function goToStep2() {
    if (selectedEvent) {
      goToStepWithDirection(2, 'forward')
    }
  }

  /** Navegación hacia atrás (SpecPurchase.md §1): Paso 2 -> Paso 1. */
  function goToStep1() {
    goToStepWithDirection(1, 'backward')
  }

  /**
   * Avance a Paso 3 (SpecPurchase.md §1): la mutación de `contactDetails`
   * y la validación de obligatoriedad ya ocurrieron en
   * `useContactDetailsForm` antes de invocar este callback.
   */
  function goToStep3() {
    goToStepWithDirection(3, 'forward')
  }

  /** Navegación hacia atrás (SpecSeatMap.md): Paso 3 -> Paso 2. */
  function goToStep2FromStep3() {
    goToStepWithDirection(2, 'backward')
  }

  /** Avance a Paso 4 (SpecPurchase.md §1): Paso 3 -> Paso 4. */
  function goToStep4FromStep3() {
    goToStepWithDirection(4, 'forward')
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
    goToStepWithDirection(3, 'backward')
  }

  /**
   * Avance a Paso 5 (SpecPurchase.md §1): invocado por `usePaymentForm`
   * únicamente tras `POST /bookings` (201) exitoso — `paymentResult` ya
   * quedó mutado en el slice antes de este callback, por lo que no hay
   * guarda adicional que revisar aquí (mismo criterio de "mutación antes
   * de la transición" que `selectedSeat`/`selectedEvent`).
   */
  function goToStep5() {
    goToStepWithDirection(5, 'forward')
  }

  /**
   * "Buy another" (SpecPurchase.md §1, §5.4 Paso 5): el reinicio del
   * slice `purchase` ya ocurrió en `useConfirmationStep` antes de invocar
   * este callback — aquí solo se vuelve a mostrar el Paso 1. No hay
   * navegación hacia atrás posible desde el Paso 5 salvo por este botón.
   */
  function goToStep1FromStep5() {
    goToStepWithDirection(1, 'backward')
  }

  /**
   * Clase del paso activo (SpecUI.md §11): agrega la animación de entrada
   * direccional solo al paso que se está mostrando; los pasos inactivos
   * mantienen `display: none` (sin cambios de comportamiento de cache).
   */
  function stepClassName(step: PurchaseStep) {
    if (step !== currentStep) {
      return 'purchase-stepper-step purchase-stepper-step-hidden'
    }
    const directionClass =
      direction === 'forward'
        ? 'purchase-stepper-step-enter-forward'
        : 'purchase-stepper-step-enter-backward'
    return `purchase-stepper-step ${directionClass}`
  }

  return (
    <div className="purchase-stepper">
      <StepperHeader currentStep={currentStep} />

      <div className={stepClassName(1)}>
        <EventSelector onNext={goToStep2} />
      </div>

      <div className={stepClassName(2)}>
        <ContactDetailsForm onBack={goToStep1} onNext={goToStep3} />
      </div>

      <div className={stepClassName(3)}>
        <SeatMapSelector onBack={goToStep2FromStep3} onNext={confirmSeatSelection} />
      </div>

      <div className={stepClassName(4)}>
        <PaymentForm onBack={goToStep3FromStep4} onPaid={goToStep5} />
      </div>

      <div className={stepClassName(5)}>
        <ConfirmationStep onBuyAnother={goToStep1FromStep5} />
      </div>
    </div>
  )
}

export default PurchaseStepper
