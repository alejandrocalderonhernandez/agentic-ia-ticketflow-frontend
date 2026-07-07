/**
 * Hook de formulario y orquestación del Paso 4 — Payment (SpecPurchase.md
 * §3, §6, §7; SpecHttp.md §4, §5.7, §5.8; SpecState.md §3.2).
 *
 * Encapsula toda la regla de negocio del paso: selección de método de
 * pago (card/paypal), formulario de tarjeta con react-hook-form +
 * zodResolver (mismo patrón que `useContactDetailsForm.ts`), el
 * autoformateo de card number (`XXXX XXXX XXXX XXXX`), el estado de
 * `isProcessing`/spinner, el manejo de error (402 declined, 409 seat
 * unavailable, otros) y la orquestación de la llamada encadenada
 * `processPayment` -> `createBooking` -> mutación de `paymentResult` en el
 * slice -> callback de avance al Paso 5. El componente de UI
 * (`PaymentForm`) no debe contener ninguna de estas reglas.
 *
 * `expirationDate` (FIX-2) usa un `<input type="month">` nativo — el
 * navegador ya entrega el valor en formato `YYYY-MM`, por lo que no
 * necesita el wrapper de autoformateo que sí requiere `cardNumber`.
 *
 * Nota sobre el payload de `POST /payment/process` (SpecHttp.md §5.7,
 * §4): el único campo permitido es `method` — los datos del formulario de
 * tarjeta se validan localmente (obligatoriedad + máscara) pero nunca se
 * envían al backend, no existe ese campo en el contrato.
 */
import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { usePurchase } from '../providers/PurchaseProvider'
import { processPayment } from '../../../api/endpoints/paymentApi'
import type { PaymentMethod } from '../../../api/endpoints/paymentApi'
import { createBooking } from '../../../api/endpoints/bookingsApi'
import type { CreateBookingRequest } from '../../../api/endpoints/bookingsApi'
import { normalizeHttpError } from '../../../api/httpErrors'
import { cardPaymentSchema } from '../../../schemas/payment.schema'
import type { CardPaymentDetails } from '../../../schemas/payment.schema'
import { showToast } from '../../../shared/components/Toast'

/**
 * URL oficial de PayPal — redirect simbólico (FIX-2, no un checkout real):
 * se abre en una pestaña nueva para no abandonar el stepper, cuyo flujo de
 * pago simulado (`processPayment` -> `createBooking`) sigue corriendo en la
 * pestaña actual (SpecPurchase.md §3, "botón de redirección simulada").
 */
const PAYPAL_URL = 'https://www.paypal.com'

/** Service fee fijo (Context.md §5.4, Paso 4 — resumen de orden). */
const SERVICE_FEE = 8

const PAYMENT_DECLINED_MESSAGE = 'Tu pago fue rechazado. Intenta nuevamente.'
const GENERIC_ERROR_MESSAGE =
  'Ocurrió un error al procesar tu pago. Intenta nuevamente.'
const SEAT_UNAVAILABLE_FALLBACK_MESSAGE =
  'El asiento seleccionado ya no está disponible.'

const EMPTY_CARD_DETAILS: CardPaymentDetails = {
  cardNumber: '',
  expirationDate: '',
  cvv: '',
  cardholderName: '',
}

/**
 * Autoformatea el número de tarjeta como `XXXX XXXX XXXX XXXX`
 * (SpecPurchase.md §3, Paso 4 — solo máscara, sin algoritmo de Luhn).
 */
export function formatCardNumber(rawValue: string): string {
  const digitsOnly = rawValue.replace(/\D/g, '').slice(0, 16)
  return digitsOnly.replace(/(.{4})/g, '$1 ').trim()
}

export interface OrderSummary {
  eventName: string
  eventDate: string
  eventTime: string
  row: number
  col: number
  zoneName: string
  basePrice: number
  serviceFee: number
  total: number
  currency: string
}

interface UsePaymentFormParams {
  /** Invocado únicamente tras `POST /bookings` (201) exitoso. */
  onPaid: () => void
}

export function usePaymentForm({ onPaid }: UsePaymentFormParams) {
  const { selectedEvent, selectedSeat, contactDetails, setPaymentResult } =
    usePurchase()

  const [method, setMethod] = useState<PaymentMethod>('card')
  const [isProcessing, setIsProcessing] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CardPaymentDetails>({
    resolver: zodResolver(cardPaymentSchema),
    defaultValues: EMPTY_CARD_DETAILS,
  })

  const cardNumberField = register('cardNumber')

  /**
   * Orquesta `POST /payment/process` -> `POST /bookings` -> mutación de
   * `paymentResult` (SpecPurchase.md §6.1, §6.2, §6.3).
   */
  async function submitPayment(paymentMethod: PaymentMethod) {
    if (!selectedEvent || !selectedSeat || !contactDetails) {
      // Guarda defensiva: no debería ocurrir dado que el Paso 4 solo se
      // alcanza con los 3 pasos previos ya completos (SpecPurchase.md §1).
      return
    }

    setIsProcessing(true)
    setErrorMessage(null)

    try {
      const paymentResponse = await processPayment({ method: paymentMethod })

      const bookingPayload: CreateBookingRequest = {
        eventId: selectedEvent.id,
        seatId: selectedSeat.seatId,
        contactEmail: contactDetails.email,
        contactPhone: contactDetails.phone,
        payment: {
          method: paymentMethod,
          transactionId: paymentResponse.transactionId,
        },
        total: selectedSeat.price + SERVICE_FEE,
      }

      const booking = await createBooking(bookingPayload)
      setPaymentResult(booking)
      showToast.success('¡Pago aprobado! Tu reservación fue creada.')
      onPaid()
    } catch (error) {
      const normalized = normalizeHttpError(error)

      if (normalized.status === 402) {
        // PAYMENT_DECLINED (SpecPurchase.md §7; Context.md §7.1: "se
        // maneja localmente en el componente de payment, no globalmente";
        // SpecUI.md §7.2: nunca como toast flotante) — permanece en Paso
        // 4, no se llama a POST /bookings, los datos del formulario no se
        // pierden (no se resetea el form con `reset()`). Solo se refleja
        // en `errorMessage`, que `PaymentForm` muestra inline.
        setErrorMessage(PAYMENT_DECLINED_MESSAGE)
      } else if (normalized.status === 409) {
        // SEAT_UNAVAILABLE (SpecPurchase.md §7, SpecState.md §3.2 —
        // comportamiento de UI documentado como pendiente): se muestra el
        // mensaje del backend tal cual y se permite reintentar, sin
        // navegación automática a otro paso.
        const data = normalized.data as { message?: string } | null
        const message = data?.message ?? SEAT_UNAVAILABLE_FALLBACK_MESSAGE
        setErrorMessage(message)
        showToast.error(message)
      } else {
        // Otros errores (400/401/500) ya cubiertos por el interceptor
        // global de httpClient.ts — solo se evita una promesa sin
        // capturar y se reactiva el botón.
        setErrorMessage(GENERIC_ERROR_MESSAGE)
        showToast.error(GENERIC_ERROR_MESSAGE)
      }
    } finally {
      setIsProcessing(false)
    }
  }

  /** Submit del formulario de tarjeta — valida obligatoriedad + máscara antes de pagar. */
  const onSubmitCard = handleSubmit(() => {
    void submitPayment('card')
  })

  /**
   * Click en el botón de PayPal — sin campos que validar (SpecPurchase.md
   * §3). Abre PayPal en una pestaña nueva (redirect simbólico, FIX-2)
   * mientras el flujo de pago simulado continúa en el stepper.
   */
  function payWithPaypal() {
    if (typeof window !== 'undefined') {
      window.open(PAYPAL_URL, '_blank', 'noopener,noreferrer')
    }
    void submitPayment('paypal')
  }

  /** Wrapper de onChange del input de card number: aplica la máscara antes de notificar a react-hook-form. */
  function handleCardNumberChange(event: ChangeEvent<HTMLInputElement>) {
    event.target.value = formatCardNumber(event.target.value)
    cardNumberField.onChange(event)
  }

  const orderSummary: OrderSummary | null =
    selectedEvent && selectedSeat
      ? {
          eventName: selectedEvent.name,
          eventDate: selectedEvent.date,
          eventTime: selectedEvent.time,
          row: selectedSeat.row,
          col: selectedSeat.col,
          zoneName: selectedSeat.zoneName,
          basePrice: selectedSeat.price,
          serviceFee: SERVICE_FEE,
          total: selectedSeat.price + SERVICE_FEE,
          currency: selectedEvent.currency,
        }
      : null

  return {
    method,
    setMethod,
    register,
    errors,
    cardNumberField,
    handleCardNumberChange,
    onSubmitCard,
    payWithPaypal,
    isProcessing,
    errorMessage,
    orderSummary,
  }
}
