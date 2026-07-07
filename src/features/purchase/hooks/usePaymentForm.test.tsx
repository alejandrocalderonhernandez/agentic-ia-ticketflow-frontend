import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { usePaymentForm, formatCardNumber } from './usePaymentForm'
import { usePurchase } from '../providers/PurchaseProvider'
import { processPayment } from '../../../api/endpoints/paymentApi'
import { createBooking } from '../../../api/endpoints/bookingsApi'
import { showToast } from '../../../shared/components/Toast'
import type { Event } from '../../../api/endpoints/eventsApi'
import type { ContactDetails } from '../../../schemas/user.schema'
import type { SelectedSeat } from '../providers/PurchaseProvider'
import type { Booking } from '../../../api/endpoints/bookingsApi'
import type { ProcessPaymentResponse } from '../../../api/endpoints/paymentApi'

/**
 * processPayment (POST /payment/process), createBooking (POST /bookings) y
 * usePurchase se mockean por completo: el hook nunca debe golpear el
 * backend real ni depender del Provider real durante el test
 * (CLAUDE.md / SpecPurchase.md §6, §7).
 */
vi.mock('../../../api/endpoints/paymentApi', () => ({
  processPayment: vi.fn(),
}))

vi.mock('../../../api/endpoints/bookingsApi', () => ({
  createBooking: vi.fn(),
}))

vi.mock('../providers/PurchaseProvider', () => ({
  usePurchase: vi.fn(),
}))

/**
 * showToast (FIX-2, sobre react-hot-toast) se mockea por completo: el hook
 * nunca debe disparar un toast real durante el test.
 */
vi.mock('../../../shared/components/Toast', () => ({
  showToast: { success: vi.fn(), error: vi.fn() },
}))

const mockEvent: Event = {
  id: 'evt-001',
  venueId: 'ven-001',
  name: 'Bad Liebre',
  date: '2025-02-15',
  time: '21:00',
  location: 'Ciudad de México, México',
  imageUrl: 'https://example.com/bad-liebre.png',
  basePrice: 150,
  currency: 'USD',
}

const mockContactDetails: ContactDetails = {
  name: 'Sofía',
  lastname: 'Hernández',
  email: 'sofia.hernandez@ticketflow.com',
  phone: '+525511223344',
}

const mockSelectedSeat: SelectedSeat = {
  seatId: 'sea-002',
  row: 1,
  col: 2,
  zoneId: 'zon-001',
  zoneName: 'VIP',
  price: 150,
}

const mockPaymentResponse: ProcessPaymentResponse = {
  transactionId: 'txn-583921',
  status: 'approved',
  message: 'Payment approved',
  processedAt: '2026-07-04 15:31:00',
}

const mockBooking: Booking = {
  id: 'TF-583921',
  status: 'confirmed',
  total: 158,
  currency: 'USD',
  contactEmail: mockContactDetails.email,
  paymentMethod: 'card',
  transactionId: 'txn-583921',
  createdAt: '2026-07-04 15:31:00',
  cancelledAt: null,
  eventId: mockEvent.id,
  eventName: mockEvent.name,
  eventDate: mockEvent.date,
  eventTime: mockEvent.time,
  location: mockEvent.location,
  seatId: mockSelectedSeat.seatId,
  row: mockSelectedSeat.row,
  col: mockSelectedSeat.col,
  zone: mockSelectedSeat.zoneName,
}

function errorWithResponse(status: number, data: unknown) {
  return {
    isAxiosError: true,
    message: `Request failed with status code ${status}`,
    response: { status, statusText: 'Error', data, headers: {}, config: {} },
  }
}

/**
 * Harness mínimo: conecta `register`/`onSubmitCard`/`payWithPaypal` a
 * elementos reales del DOM, replicando el wiring exacto de
 * `PaymentForm.tsx` (spread de `cardNumberField` seguido del `onChange` con
 * máscara; `expirationDate` como `<input type="month">` nativo, sin
 * wrapper de autoformateo, FIX-2), sin repetir su markup completo.
 */
function PaymentFormHarness({ onPaid }: { onPaid: () => void }) {
  const {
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
  } = usePaymentForm({ onPaid })

  return (
    <div>
      <button type="button" onClick={() => setMethod('card')}>
        card
      </button>
      <button type="button" onClick={() => setMethod('paypal')}>
        paypal
      </button>

      {method === 'card' && (
        <form onSubmit={onSubmitCard}>
          <input
            aria-label="cardNumber"
            {...cardNumberField}
            onChange={handleCardNumberChange}
          />
          {errors.cardNumber && <span>{errors.cardNumber.message}</span>}
          <input
            aria-label="expirationDate"
            type="month"
            {...register('expirationDate')}
          />
          {errors.expirationDate && (
            <span>{errors.expirationDate.message}</span>
          )}
          <input aria-label="cvv" {...register('cvv')} />
          {errors.cvv && <span>{errors.cvv.message}</span>}
          <input aria-label="cardholderName" {...register('cardholderName')} />
          {errors.cardholderName && (
            <span>{errors.cardholderName.message}</span>
          )}
          <button type="submit" disabled={isProcessing}>
            Pay
          </button>
        </form>
      )}

      {method === 'paypal' && (
        <button type="button" onClick={payWithPaypal} disabled={isProcessing}>
          Pay with PayPal
        </button>
      )}

      {errorMessage && <p role="alert">{errorMessage}</p>}
      {isProcessing && <span role="status">processing</span>}
      {orderSummary && <span data-testid="total">{orderSummary.total}</span>}
    </div>
  )
}

function renderHarness(onPaid: Mock = vi.fn()) {
  return { onPaid, ...render(<PaymentFormHarness onPaid={onPaid} />) }
}

/** Completa el formulario de tarjeta con datos válidos según cardPaymentSchema. */
function fillValidCardForm() {
  fireEvent.change(screen.getByLabelText('cardNumber'), {
    target: { value: '4111111111111111' },
  })
  fireEvent.change(screen.getByLabelText('expirationDate'), {
    target: { value: '2029-12' },
  })
  fireEvent.change(screen.getByLabelText('cvv'), { target: { value: '123' } })
  fireEvent.change(screen.getByLabelText('cardholderName'), {
    target: { value: 'Sofía Hernández' },
  })
}

function setupPurchaseMock(
  overrides: Partial<{
    selectedEvent: Event | null
    selectedSeat: SelectedSeat | null
    contactDetails: ContactDetails | null
  }> = {},
) {
  const setPaymentResultMock = vi.fn()
  ;(usePurchase as Mock).mockReturnValue({
    selectedEvent: mockEvent,
    selectedSeat: mockSelectedSeat,
    contactDetails: mockContactDetails,
    setPaymentResult: setPaymentResultMock,
    ...overrides,
  })
  return setPaymentResultMock
}

describe('usePaymentForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // `payWithPaypal` siempre invoca `window.open` (FIX-2) — se mockea
    // globalmente para no navegar de verdad ni ensuciar la consola con el
    // "Not implemented" de jsdom en los tests que no verifican este detalle.
    vi.spyOn(window, 'open').mockImplementation(() => null)
  })

  describe('formatCardNumber (autoformateo XXXX XXXX XXXX XXXX)', () => {
    it('debería formatear 16 dígitos en 4 grupos de 4 separados por espacio', () => {
      // Given/When: se formatea un número de tarjeta completo
      const result = formatCardNumber('4111111111111111')

      // Then: queda agrupado de 4 en 4
      expect(result).toBe('4111 1111 1111 1111')
    })

    it('debería ignorar caracteres no numéricos', () => {
      // Given/When: el valor crudo incluye guiones y espacios
      const result = formatCardNumber('4111-1111 1111a1111')

      // Then: solo se conservan los dígitos, ya agrupados
      expect(result).toBe('4111 1111 1111 1111')
    })

    it('debería truncar a 16 dígitos cuando el valor crudo tiene más', () => {
      // Given/When: se ingresan más de 16 dígitos
      const result = formatCardNumber('41111111111111119999')

      // Then: se descartan los dígitos sobrantes
      expect(result).toBe('4111 1111 1111 1111')
    })

    it('debería devolver cadena vacía cuando no hay dígitos', () => {
      // Given/When: el valor crudo no contiene dígitos
      const result = formatCardNumber('abc')

      // Then: no hay nada que formatear
      expect(result).toBe('')
    })

    it('debería devolver un grupo parcial sin espacio final cuando hay menos de 4 dígitos', () => {
      // Given/When: se ingresan solo 2 dígitos
      const result = formatCardNumber('41')

      // Then: se muestra el grupo parcial, sin trailing space
      expect(result).toBe('41')
    })
  })

  describe('happy path — tarjeta', () => {
    it('debería aprobar el pago con tarjeta, crear el booking, guardar paymentResult y avanzar al Paso 5', async () => {
      // Given: los 3 pasos previos ya completos y ambas llamadas HTTP resuelven con éxito
      const setPaymentResultMock = setupPurchaseMock()
      ;(processPayment as Mock).mockResolvedValue(mockPaymentResponse)
      ;(createBooking as Mock).mockResolvedValue(mockBooking)
      const onPaid = vi.fn()
      renderHarness(onPaid)

      // When: se completa el formulario de tarjeta con datos válidos y se envía
      fillValidCardForm()
      fireEvent.click(screen.getByRole('button', { name: 'Pay' }))

      // Then: se procesa el pago, se crea el booking con el payload exacto y se avanza al Paso 5
      await waitFor(() => {
        expect(processPayment).toHaveBeenCalledWith({ method: 'card' })
      })
      await waitFor(() => {
        expect(createBooking).toHaveBeenCalledWith({
          eventId: mockEvent.id,
          seatId: mockSelectedSeat.seatId,
          contactEmail: mockContactDetails.email,
          contactPhone: mockContactDetails.phone,
          payment: {
            method: 'card',
            transactionId: mockPaymentResponse.transactionId,
          },
          total: mockSelectedSeat.price + 8,
        })
      })
      expect(setPaymentResultMock).toHaveBeenCalledWith(mockBooking)
      expect(onPaid).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()

      // Then: se notifica el éxito del pago vía showToast.success (FIX-2)
      expect(showToast.success).toHaveBeenCalledWith(
        '¡Pago aprobado! Tu reservación fue creada.',
      )
      expect(showToast.error).not.toHaveBeenCalled()
    })
  })

  describe('happy path — PayPal', () => {
    it('debería aprobar el pago con PayPal (sin campos de formulario), crear el booking y avanzar al Paso 5', async () => {
      // Given: método PayPal, sin campos que validar (SpecPurchase.md §3)
      const setPaymentResultMock = setupPurchaseMock()
      const paypalPaymentResponse = {
        ...mockPaymentResponse,
        transactionId: 'txn-000111',
      }
      const paypalBooking = { ...mockBooking, paymentMethod: 'paypal' as const }
      ;(processPayment as Mock).mockResolvedValue(paypalPaymentResponse)
      ;(createBooking as Mock).mockResolvedValue(paypalBooking)
      const onPaid = vi.fn()
      renderHarness(onPaid)

      // When: se selecciona PayPal y se hace click en pagar
      fireEvent.click(screen.getByRole('button', { name: 'paypal' }))
      fireEvent.click(screen.getByRole('button', { name: 'Pay with PayPal' }))

      // Then: se procesa el pago con method paypal y se crea el booking correspondiente
      await waitFor(() => {
        expect(processPayment).toHaveBeenCalledWith({ method: 'paypal' })
      })
      await waitFor(() => {
        expect(createBooking).toHaveBeenCalledWith(
          expect.objectContaining({
            payment: {
              method: 'paypal',
              transactionId: paypalPaymentResponse.transactionId,
            },
          }),
        )
      })
      expect(setPaymentResultMock).toHaveBeenCalledWith(paypalBooking)
      expect(onPaid).toHaveBeenCalledTimes(1)
      expect(showToast.success).toHaveBeenCalledWith(
        '¡Pago aprobado! Tu reservación fue creada.',
      )
    })
  })

  describe('payWithPaypal — redirect simbólico a PayPal (FIX-2)', () => {
    it('debería abrir https://www.paypal.com en una pestaña nueva al hacer click en "Pay with PayPal"', async () => {
      // Given: método PayPal, con window.open espiado (beforeEach) sin abrir una pestaña real
      setupPurchaseMock()
      ;(processPayment as Mock).mockResolvedValue(mockPaymentResponse)
      ;(createBooking as Mock).mockResolvedValue(mockBooking)
      renderHarness()

      // When: se selecciona PayPal y se hace click en pagar
      fireEvent.click(screen.getByRole('button', { name: 'paypal' }))
      fireEvent.click(screen.getByRole('button', { name: 'Pay with PayPal' }))

      // Then: se abre PayPal en una pestaña nueva, sin exponer un opener (noopener,noreferrer)
      expect(window.open).toHaveBeenCalledWith(
        'https://www.paypal.com',
        '_blank',
        'noopener,noreferrer',
      )
    })
  })

  describe('validación del formulario de tarjeta', () => {
    it('no debería llamar a processPayment cuando se envía el formulario de tarjeta con todos los campos vacíos', async () => {
      // Given: el formulario de tarjeta sin completar
      setupPurchaseMock()
      renderHarness()

      // When: se hace submit sin llenar ningún campo
      fireEvent.click(screen.getByRole('button', { name: 'Pay' }))

      // Then: la validación de Zod (cardPaymentSchema) bloquea el envío
      await waitFor(() => {
        expect(
          screen.getByText('El número de tarjeta es obligatorio'),
        ).toBeInTheDocument()
      })
      expect(screen.getByText('La fecha de expiración es obligatoria')).toBeInTheDocument()
      expect(screen.getByText('El CVV es obligatorio')).toBeInTheDocument()
      expect(screen.getByText('El nombre del titular es obligatorio')).toBeInTheDocument()
      expect(processPayment).not.toHaveBeenCalled()
    })

    it('no debería llamar a processPayment cuando el formato de los campos es inválido (mismatch de la máscara)', async () => {
      // Given: campos completos pero con formato inválido (sin la máscara esperada)
      setupPurchaseMock()
      renderHarness()

      // When: se llenan los campos directamente sin pasar por el autoformateo (valor crudo inválido)
      fireEvent.change(screen.getByLabelText('cardNumber'), {
        target: { value: '123' },
      })
      fireEvent.change(screen.getByLabelText('expirationDate'), {
        target: { value: '1' },
      })
      fireEvent.change(screen.getByLabelText('cvv'), { target: { value: '12' } })
      fireEvent.change(screen.getByLabelText('cardholderName'), {
        target: { value: 'Sofía' },
      })
      fireEvent.click(screen.getByRole('button', { name: 'Pay' }))

      // Then: el CVV con formato inválido bloquea el envío
      await waitFor(() => {
        expect(screen.getByText('El CVV debe tener 3 dígitos')).toBeInTheDocument()
      })
      expect(processPayment).not.toHaveBeenCalled()
    })
  })

  describe('estado de loading (isProcessing)', () => {
    it('debería mostrar el estado de procesamiento mientras la petición está en curso y ocultarlo al finalizar', async () => {
      // Given: processPayment queda pendiente hasta que se resuelva manualmente
      setupPurchaseMock()
      let resolveProcessPayment: (value: ProcessPaymentResponse) => void = () => {}
      ;(processPayment as Mock).mockReturnValue(
        new Promise<ProcessPaymentResponse>((resolve) => {
          resolveProcessPayment = resolve
        }),
      )
      ;(createBooking as Mock).mockResolvedValue(mockBooking)
      renderHarness()

      // When: se completa el formulario y se envía
      fillValidCardForm()
      fireEvent.click(screen.getByRole('button', { name: 'Pay' }))

      // Then: mientras la petición está en curso, se refleja el estado de procesamiento y el botón se deshabilita
      await waitFor(() => {
        expect(screen.getByRole('status')).toBeInTheDocument()
      })
      expect(screen.getByRole('button', { name: 'Pay' })).toBeDisabled()

      // When: la petición resuelve
      resolveProcessPayment(mockPaymentResponse)

      // Then: el estado de procesamiento desaparece al finalizar
      await waitFor(() => {
        expect(screen.queryByRole('status')).not.toBeInTheDocument()
      })
    })
  })

  describe('error 402 — PAYMENT_DECLINED', () => {
    it('debería mostrar el mensaje exacto de rechazo, reactivar el botón y no perder los datos del formulario, sin llamar a createBooking', async () => {
      // Given: POST /payment/process rechaza con 402 PAYMENT_DECLINED
      setupPurchaseMock()
      ;(processPayment as Mock).mockRejectedValue(
        errorWithResponse(402, {
          error: 'PAYMENT_DECLINED',
          message: 'Payment was declined',
        }),
      )
      renderHarness()

      // When: se completa el formulario y se envía
      fillValidCardForm()
      fireEvent.click(screen.getByRole('button', { name: 'Pay' }))

      // Then: se muestra el mensaje exacto de rechazo y el botón se reactiva
      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Tu pago fue rechazado. Intenta nuevamente.',
        )
      })
      expect(screen.getByRole('button', { name: 'Pay' })).toBeEnabled()
      expect(screen.queryByRole('status')).not.toBeInTheDocument()

      // Then: los datos del formulario no se pierden
      expect(screen.getByLabelText('cardNumber')).toHaveValue(
        '4111 1111 1111 1111',
      )
      expect(screen.getByLabelText('expirationDate')).toHaveValue('2029-12')
      expect(screen.getByLabelText('cvv')).toHaveValue('123')
      expect(screen.getByLabelText('cardholderName')).toHaveValue(
        'Sofía Hernández',
      )

      // Then: no se llama a POST /bookings tras un pago rechazado
      expect(createBooking).not.toHaveBeenCalled()

      // Then: PAYMENT_DECLINED (402) nunca se notifica como toast flotante
      // (Context.md §7.1, SpecUI.md §7.2) — se maneja únicamente inline,
      // vía `errorMessage`, dentro del propio formulario de pago.
      expect(showToast.error).not.toHaveBeenCalled()
    })
  })

  describe('error 409 — SEAT_UNAVAILABLE', () => {
    it('debería mostrar el mensaje del backend tal cual y reactivar el botón cuando POST /bookings responde 409', async () => {
      // Given: el pago se aprueba, pero POST /bookings rechaza con 409 SEAT_UNAVAILABLE
      setupPurchaseMock()
      ;(processPayment as Mock).mockResolvedValue(mockPaymentResponse)
      ;(createBooking as Mock).mockRejectedValue(
        errorWithResponse(409, {
          error: 'SEAT_UNAVAILABLE',
          message: 'El asiento sea-002 ya fue reservado por otro usuario.',
        }),
      )
      renderHarness()

      // When: se completa el formulario y se envía
      fillValidCardForm()
      fireEvent.click(screen.getByRole('button', { name: 'Pay' }))

      // Then: se muestra el mensaje del backend tal cual y el botón se reactiva
      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'El asiento sea-002 ya fue reservado por otro usuario.',
        )
      })
      expect(screen.getByRole('button', { name: 'Pay' })).toBeEnabled()

      // Then: se notifica el mismo mensaje vía showToast.error (FIX-2)
      expect(showToast.error).toHaveBeenCalledWith(
        'El asiento sea-002 ya fue reservado por otro usuario.',
      )
    })

    it('debería usar el mensaje de fallback cuando el 409 no trae message en el body', async () => {
      // Given: 409 sin campo message en el body de respuesta
      setupPurchaseMock()
      ;(processPayment as Mock).mockResolvedValue(mockPaymentResponse)
      ;(createBooking as Mock).mockRejectedValue(
        errorWithResponse(409, { error: 'SEAT_UNAVAILABLE' }),
      )
      renderHarness()

      // When: se completa el formulario y se envía
      fillValidCardForm()
      fireEvent.click(screen.getByRole('button', { name: 'Pay' }))

      // Then: se usa el mensaje de fallback fijo
      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'El asiento seleccionado ya no está disponible.',
        )
      })
      expect(showToast.error).toHaveBeenCalledWith(
        'El asiento seleccionado ya no está disponible.',
      )
    })
  })

  describe('otros errores', () => {
    it('debería mostrar el mensaje genérico y reactivar el botón ante un error inesperado (ej. 500)', async () => {
      // Given: POST /payment/process rechaza con un error de servidor inesperado
      setupPurchaseMock()
      ;(processPayment as Mock).mockRejectedValue(
        errorWithResponse(500, { error: 'INTERNAL_ERROR' }),
      )
      renderHarness()

      // When: se completa el formulario y se envía
      fillValidCardForm()
      fireEvent.click(screen.getByRole('button', { name: 'Pay' }))

      // Then: se muestra el mensaje genérico y el botón se reactiva
      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Ocurrió un error al procesar tu pago. Intenta nuevamente.',
        )
      })
      expect(screen.getByRole('button', { name: 'Pay' })).toBeEnabled()

      // Then: se notifica el error genérico vía showToast.error (FIX-2)
      expect(showToast.error).toHaveBeenCalledWith(
        'Ocurrió un error al procesar tu pago. Intenta nuevamente.',
      )
    })

    it('debería mostrar el mensaje genérico ante un error de red sin respuesta del servidor', async () => {
      // Given: error de red sin AxiosError.response (ej. timeout)
      setupPurchaseMock()
      ;(processPayment as Mock).mockRejectedValue(new Error('Network Error'))
      renderHarness()

      // When: se completa el formulario y se envía
      fillValidCardForm()
      fireEvent.click(screen.getByRole('button', { name: 'Pay' }))

      // Then: se muestra el mensaje genérico
      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent(
          'Ocurrió un error al procesar tu pago. Intenta nuevamente.',
        )
      })
    })
  })

  describe('guarda defensiva', () => {
    it('no debería llamar a processPayment cuando falta selectedEvent, selectedSeat o contactDetails', async () => {
      // Given: el Paso 4 se alcanza sin uno de los 3 datos previos (caso defensivo, no debería ocurrir en uso normal)
      setupPurchaseMock({ selectedSeat: null })
      renderHarness()

      // When: se intenta pagar con PayPal (sin validación de formulario de por medio)
      fireEvent.click(screen.getByRole('button', { name: 'paypal' }))
      fireEvent.click(screen.getByRole('button', { name: 'Pay with PayPal' }))

      // Then: no se dispara ninguna llamada HTTP ni se muestra el estado de procesamiento
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(processPayment).not.toHaveBeenCalled()
      expect(createBooking).not.toHaveBeenCalled()
      expect(screen.queryByRole('status')).not.toBeInTheDocument()
    })
  })

  describe('orderSummary', () => {
    it('debería calcular el total como price + service fee ($8) cuando hay evento y asiento seleccionados', () => {
      // Given/When: se monta el hook con selectedEvent y selectedSeat ya poblados
      setupPurchaseMock()
      renderHarness()

      // Then: el resumen de orden refleja el total exacto
      expect(screen.getByTestId('total')).toHaveTextContent('158')
    })

    it('no debería exponer orderSummary cuando falta selectedEvent o selectedSeat', () => {
      // Given/When: falta el asiento seleccionado
      setupPurchaseMock({ selectedSeat: null })
      renderHarness()

      // Then: no se muestra el resumen de orden
      expect(screen.queryByTestId('total')).not.toBeInTheDocument()
    })
  })
})
