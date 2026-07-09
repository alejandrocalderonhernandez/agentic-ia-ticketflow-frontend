/**
 * Paso 4 del Purchase Flow — Payment (SpecPurchase.md §1, §3, §6, §7;
 * Context.md §5.4).
 *
 * Componente de UI puro: toda la regla de negocio (selección de método de
 * pago, validación del formulario de tarjeta, autoformateo de máscaras,
 * orquestación `POST /payment/process` -> `POST /bookings`, manejo de
 * errores 402/409 y el cálculo del resumen de orden) vive en
 * `usePaymentForm`. Este componente solo decide qué formulario renderizar
 * según el método elegido y refleja el estado de `isProcessing`/error.
 */
import {
  CreditCard,
  Calendar,
  Lock,
  User,
  Wallet,
  ChevronLeft,
} from 'lucide-react'
import { usePaymentForm } from '../hooks/usePaymentForm'
import type { PaymentMethod } from '../../../api/endpoints/paymentApi'
import './PaymentForm.css'

interface PaymentFormProps {
  onBack: () => void
  onPaid: () => void
}

function PaymentForm({ onBack, onPaid }: PaymentFormProps) {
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

  function handleMethodChange(nextMethod: PaymentMethod) {
    setMethod(nextMethod)
  }

  return (
    <section className="payment-form">
      <h2>Payment</h2>

      <div className="payment-form-layout">
        <div className="payment-form-column">
          <div
            className="payment-method-selector"
            role="radiogroup"
            aria-label="Payment method"
          >
            <button
              type="button"
              role="radio"
              aria-checked={method === 'card'}
              className={
                method === 'card'
                  ? 'payment-method-option payment-method-option-active'
                  : 'payment-method-option'
              }
              disabled={isProcessing}
              onClick={() => handleMethodChange('card')}
              data-testid="payment-method-card-button"
            >
              <CreditCard aria-hidden="true" />
              Credit card
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={method === 'paypal'}
              className={
                method === 'paypal'
                  ? 'payment-method-option payment-method-option-active'
                  : 'payment-method-option'
              }
              disabled={isProcessing}
              onClick={() => handleMethodChange('paypal')}
              data-testid="payment-method-paypal-button"
            >
              <Wallet aria-hidden="true" />
              PayPal
            </button>
          </div>

          {method === 'card' && (
            <form onSubmit={onSubmitCard} noValidate data-testid="payment-card-form">
              <div className="payment-field">
                <label htmlFor="cardNumber">Card number</label>
                <div className="payment-input-wrapper">
                  <CreditCard className="payment-input-icon" aria-hidden="true" />
                  <input
                    id="cardNumber"
                    inputMode="numeric"
                    placeholder="XXXX XXXX XXXX XXXX"
                    maxLength={19}
                    aria-invalid={Boolean(errors.cardNumber)}
                    data-testid="payment-card-number-input"
                    {...cardNumberField}
                    onChange={handleCardNumberChange}
                  />
                </div>
                {errors.cardNumber && (
                  <span className="payment-field-error">
                    {errors.cardNumber.message}
                  </span>
                )}
              </div>

              <div className="payment-field-row">
                <div className="payment-field">
                  <label htmlFor="expirationDate">Expiration date</label>
                  <div className="payment-input-wrapper">
                    <Calendar className="payment-input-icon" aria-hidden="true" />
                    <input
                      id="expirationDate"
                      type="month"
                      aria-invalid={Boolean(errors.expirationDate)}
                      data-testid="payment-expiration-date-input"
                      {...register('expirationDate')}
                    />
                  </div>
                  {errors.expirationDate && (
                    <span className="payment-field-error">
                      {errors.expirationDate.message}
                    </span>
                  )}
                </div>

                <div className="payment-field">
                  <label htmlFor="cvv">CVV</label>
                  <div className="payment-input-wrapper">
                    <Lock className="payment-input-icon" aria-hidden="true" />
                    <input
                      id="cvv"
                      inputMode="numeric"
                      placeholder="123"
                      maxLength={3}
                      aria-invalid={Boolean(errors.cvv)}
                      data-testid="payment-cvv-input"
                      {...register('cvv')}
                    />
                  </div>
                  {errors.cvv && (
                    <span className="payment-field-error">
                      {errors.cvv.message}
                    </span>
                  )}
                </div>
              </div>

              <div className="payment-field">
                <label htmlFor="cardholderName">Cardholder name</label>
                <div className="payment-input-wrapper">
                  <User className="payment-input-icon" aria-hidden="true" />
                  <input
                    id="cardholderName"
                    autoComplete="cc-name"
                    placeholder="Nombre y apellido"
                    aria-invalid={Boolean(errors.cardholderName)}
                    data-testid="payment-cardholder-name-input"
                    {...register('cardholderName')}
                  />
                </div>
                {errors.cardholderName && (
                  <span className="payment-field-error">
                    {errors.cardholderName.message}
                  </span>
                )}
              </div>

              {errorMessage && (
                <p role="alert" className="payment-error-message">
                  {errorMessage}
                </p>
              )}

              <div className="purchase-step-actions">
                <button
                  type="button"
                  className="purchase-back-button"
                  onClick={onBack}
                  disabled={isProcessing}
                  data-testid="payment-card-back-button"
                >
                  <ChevronLeft aria-hidden="true" />
                  Back
                </button>
                <button
                  type="submit"
                  className="purchase-next-button payment-pay-button btn-primary"
                  disabled={isProcessing}
                  data-testid="payment-card-pay-button"
                >
                  {isProcessing ? (
                    <span
                      className="payment-spinner"
                      role="status"
                      aria-label="Procesando pago"
                    />
                  ) : (
                    <>
                      <CreditCard aria-hidden="true" />
                      Pay
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {method === 'paypal' && (
            <div className="payment-paypal">
              <p className="payment-paypal-hint">
                Serás redirigido a PayPal (paypal.com, en una pestaña nueva) para
                completar tu pago (simulado).
              </p>

              {errorMessage && (
                <p role="alert" className="payment-error-message">
                  {errorMessage}
                </p>
              )}

              <div className="purchase-step-actions">
                <button
                  type="button"
                  className="purchase-back-button"
                  onClick={onBack}
                  disabled={isProcessing}
                  data-testid="payment-paypal-back-button"
                >
                  <ChevronLeft aria-hidden="true" />
                  Back
                </button>
                <button
                  type="button"
                  className="purchase-next-button payment-pay-button btn-primary"
                  onClick={payWithPaypal}
                  disabled={isProcessing}
                  data-testid="payment-paypal-pay-button"
                >
                  {isProcessing ? (
                    <span
                      className="payment-spinner"
                      role="status"
                      aria-label="Procesando pago"
                    />
                  ) : (
                    <>
                      <Wallet aria-hidden="true" />
                      Pay with PayPal
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        <aside className="payment-order-summary">
          <h3>Order summary</h3>
          {orderSummary && (
            <>
              <p className="payment-order-summary-line payment-order-summary-event">
                {orderSummary.eventName}
              </p>
              <p className="payment-order-summary-line">
                {orderSummary.eventDate} · {orderSummary.eventTime}
              </p>
              <p className="payment-order-summary-line">
                Fila {orderSummary.row} · Columna {orderSummary.col} ·{' '}
                {orderSummary.zoneName}
              </p>
              <div className="payment-order-summary-totals">
                <div className="payment-order-summary-row">
                  <span>Base price</span>
                  <span>
                    {orderSummary.currency} {orderSummary.basePrice.toFixed(2)}
                  </span>
                </div>
                <div className="payment-order-summary-row">
                  <span>Service fee</span>
                  <span>
                    {orderSummary.currency}{' '}
                    {orderSummary.serviceFee.toFixed(2)}
                  </span>
                </div>
                <div className="payment-order-summary-row payment-order-summary-total">
                  <span>Total</span>
                  <span>
                    {orderSummary.currency} {orderSummary.total.toFixed(2)}
                  </span>
                </div>
              </div>
            </>
          )}
        </aside>
      </div>
    </section>
  )
}

export default PaymentForm
