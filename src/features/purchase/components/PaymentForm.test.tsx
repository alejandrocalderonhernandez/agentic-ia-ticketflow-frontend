import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import PaymentForm from './PaymentForm'
import { usePaymentForm } from '../hooks/usePaymentForm'
import type { OrderSummary } from '../hooks/usePaymentForm'

/**
 * PaymentForm es un componente de UI puro: toda la regla de negocio
 * (selección de método, validación del formulario de tarjeta, autoformateo
 * de máscaras, orquestación del pago y manejo de errores) vive en
 * usePaymentForm, ya cubierto por su propio test. Aquí solo se verifica
 * render básico — qué se muestra/oculta según método/estado, y el wiring de
 * los callbacks recibidos por props (SpecPurchase.md §3, §7).
 */
vi.mock('../hooks/usePaymentForm', () => ({
  usePaymentForm: vi.fn(),
}))

function registerField(name: string) {
  return { name, onChange: vi.fn(), onBlur: vi.fn(), ref: vi.fn() }
}

const mockOrderSummary: OrderSummary = {
  eventName: 'Bad Liebre',
  eventDate: '2025-02-15',
  eventTime: '21:00',
  row: 1,
  col: 2,
  zoneName: 'VIP',
  basePrice: 150,
  serviceFee: 8,
  total: 158,
  currency: 'USD',
}

function setupHookMock(
  overrides: Partial<ReturnType<typeof usePaymentForm>> = {},
) {
  ;(usePaymentForm as Mock).mockReturnValue({
    method: 'card',
    setMethod: vi.fn(),
    register: registerField,
    errors: {},
    cardNumberField: registerField('cardNumber'),
    handleCardNumberChange: vi.fn(),
    onSubmitCard: vi.fn((event?: { preventDefault?: () => void }) => {
      event?.preventDefault?.()
    }),
    payWithPaypal: vi.fn(),
    isProcessing: false,
    errorMessage: null,
    orderSummary: mockOrderSummary,
    ...overrides,
  })
}

describe('PaymentForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('debería renderizar el formulario de tarjeta cuando method es "card"', () => {
    // Given: el hook reporta method 'card'
    setupHookMock({ method: 'card' })

    // When: se renderiza PaymentForm
    render(<PaymentForm onBack={vi.fn()} onPaid={vi.fn()} />)

    // Then: se muestran los 4 campos del formulario de tarjeta
    expect(screen.getByLabelText('Card number')).toBeInTheDocument()
    expect(screen.getByLabelText('Expiration date')).toBeInTheDocument()
    expect(screen.getByLabelText('CVV')).toBeInTheDocument()
    expect(screen.getByLabelText('Cardholder name')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Pay with PayPal' }),
    ).not.toBeInTheDocument()
  })

  it('debería renderizar el input de expiration date como un date picker nativo (type="month", FIX-2)', () => {
    // Given: el hook reporta method 'card'
    setupHookMock({ method: 'card' })

    // When: se renderiza PaymentForm
    render(<PaymentForm onBack={vi.fn()} onPaid={vi.fn()} />)

    // Then: el input nativo usa type="month" (ya no es texto con máscara MM/YY)
    expect(screen.getByLabelText('Expiration date')).toHaveAttribute(
      'type',
      'month',
    )
  })

  it('debería renderizar el botón de PayPal cuando method es "paypal"', () => {
    // Given: el hook reporta method 'paypal'
    setupHookMock({ method: 'paypal' })

    // When: se renderiza PaymentForm
    render(<PaymentForm onBack={vi.fn()} onPaid={vi.fn()} />)

    // Then: se muestra el botón de PayPal y no el formulario de tarjeta
    expect(
      screen.getByRole('button', { name: 'Pay with PayPal' }),
    ).toBeInTheDocument()
    expect(screen.queryByLabelText('Card number')).not.toBeInTheDocument()
  })

  it('debería invocar setMethod con "paypal" al hacer click en el radio de PayPal', () => {
    // Given: el hook con setMethod espiable
    const setMethodMock = vi.fn()
    setupHookMock({ setMethod: setMethodMock })

    // When: se renderiza PaymentForm y se hace click en "PayPal"
    render(<PaymentForm onBack={vi.fn()} onPaid={vi.fn()} />)
    fireEvent.click(screen.getByRole('radio', { name: 'PayPal' }))

    // Then: se invoca setMethod con 'paypal'
    expect(setMethodMock).toHaveBeenCalledWith('paypal')
  })

  it('debería invocar setMethod con "card" al hacer click en el radio de Credit card', () => {
    // Given: el hook reporta method 'paypal', con setMethod espiable
    const setMethodMock = vi.fn()
    setupHookMock({ method: 'paypal', setMethod: setMethodMock })

    // When: se renderiza PaymentForm y se hace click en "Credit card"
    render(<PaymentForm onBack={vi.fn()} onPaid={vi.fn()} />)
    fireEvent.click(screen.getByRole('radio', { name: 'Credit card' }))

    // Then: se invoca setMethod con 'card'
    expect(setMethodMock).toHaveBeenCalledWith('card')
  })

  it('debería mostrar los mensajes de error de cada campo cuando el hook reporta errores de validación', () => {
    // Given: el hook reporta errores de Zod para los 4 campos de tarjeta
    setupHookMock({
      errors: {
        cardNumber: { type: 'invalid', message: 'Formato inválido — usa XXXX XXXX XXXX XXXX' },
        expirationDate: { type: 'invalid', message: 'Formato inválido — usa MM/YY' },
        cvv: { type: 'invalid', message: 'El CVV debe tener 3 dígitos' },
        cardholderName: { type: 'too_small', message: 'El nombre del titular es obligatorio' },
      },
    } as never)

    // When: se renderiza PaymentForm
    render(<PaymentForm onBack={vi.fn()} onPaid={vi.fn()} />)

    // Then: cada campo muestra su mensaje de error y aria-invalid=true
    expect(
      screen.getByText('Formato inválido — usa XXXX XXXX XXXX XXXX'),
    ).toBeInTheDocument()
    expect(screen.getByText('Formato inválido — usa MM/YY')).toBeInTheDocument()
    expect(screen.getByText('El CVV debe tener 3 dígitos')).toBeInTheDocument()
    expect(
      screen.getByText('El nombre del titular es obligatorio'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Card number')).toHaveAttribute(
      'aria-invalid',
      'true',
    )
  })

  it('debería mostrar el mensaje de error general con role alert cuando errorMessage está presente', () => {
    // Given: el hook reporta un error de pago (402/409/genérico)
    setupHookMock({ errorMessage: 'Tu pago fue rechazado. Intenta nuevamente.' })

    // When: se renderiza PaymentForm
    render(<PaymentForm onBack={vi.fn()} onPaid={vi.fn()} />)

    // Then: se muestra el mensaje accesible vía role alert
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Tu pago fue rechazado. Intenta nuevamente.',
    )
  })

  it('debería mostrar el mensaje de error y el spinner también en el método PayPal', () => {
    // Given: el hook reporta method 'paypal', un error y un pago en curso
    setupHookMock({
      method: 'paypal',
      errorMessage: 'El asiento seleccionado ya no está disponible.',
      isProcessing: true,
    })

    // When: se renderiza PaymentForm
    render(<PaymentForm onBack={vi.fn()} onPaid={vi.fn()} />)

    // Then: se muestra el error y el spinner dentro del bloque de PayPal
    expect(screen.getByRole('alert')).toHaveTextContent(
      'El asiento seleccionado ya no está disponible.',
    )
    expect(screen.getByRole('status', { name: 'Procesando pago' })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Pay with PayPal' }),
    ).not.toBeInTheDocument()
  })

  it('debería mostrar el spinner y deshabilitar los botones cuando isProcessing es true', () => {
    // Given: el hook reporta un pago en curso
    setupHookMock({ isProcessing: true })

    // When: se renderiza PaymentForm
    render(<PaymentForm onBack={vi.fn()} onPaid={vi.fn()} />)

    // Then: se muestra el spinner accesible y los botones quedan deshabilitados
    expect(screen.getByRole('status', { name: 'Procesando pago' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Back' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Pay' })).not.toBeInTheDocument()
  })

  it('debería invocar onBack al hacer click en el botón Back', () => {
    // Given: el hook con estado por defecto
    setupHookMock()
    const onBack = vi.fn()

    // When: se renderiza PaymentForm y se hace click en Back
    render(<PaymentForm onBack={onBack} onPaid={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))

    // Then: se invoca el callback onBack recibido por props
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('debería invocar el onSubmitCard del hook al enviar el formulario de tarjeta', () => {
    // Given: el hook con un onSubmitCard espiable
    const onSubmitCardMock = vi.fn((event?: { preventDefault?: () => void }) => {
      event?.preventDefault?.()
    })
    setupHookMock({ onSubmitCard: onSubmitCardMock })

    // When: se renderiza PaymentForm y se hace click en Pay (submit)
    render(<PaymentForm onBack={vi.fn()} onPaid={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Pay' }))

    // Then: se invoca el onSubmitCard expuesto por usePaymentForm
    expect(onSubmitCardMock).toHaveBeenCalledTimes(1)
  })

  it('debería invocar payWithPaypal al hacer click en el botón de PayPal', () => {
    // Given: el hook en method paypal con payWithPaypal espiable
    const payWithPaypalMock = vi.fn()
    setupHookMock({ method: 'paypal', payWithPaypal: payWithPaypalMock })

    // When: se renderiza PaymentForm y se hace click en "Pay with PayPal"
    render(<PaymentForm onBack={vi.fn()} onPaid={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Pay with PayPal' }))

    // Then: se invoca payWithPaypal
    expect(payWithPaypalMock).toHaveBeenCalledTimes(1)
  })

  it('debería renderizar el resumen de orden cuando orderSummary está disponible', () => {
    // Given: el hook expone un orderSummary ya calculado
    setupHookMock({ orderSummary: mockOrderSummary })

    // When: se renderiza PaymentForm
    render(<PaymentForm onBack={vi.fn()} onPaid={vi.fn()} />)

    // Then: se muestran los datos del resumen, incluido el total (base + service fee)
    expect(screen.getByText('Bad Liebre')).toBeInTheDocument()
    expect(screen.getByText('USD 158.00')).toBeInTheDocument()
  })

  it('no debería renderizar el resumen de orden cuando orderSummary es null', () => {
    // Given: el hook aún no resolvió el resumen de orden
    setupHookMock({ orderSummary: null })

    // When: se renderiza PaymentForm
    render(<PaymentForm onBack={vi.fn()} onPaid={vi.fn()} />)

    // Then: no se muestra ningún dato del resumen
    expect(screen.queryByText('Bad Liebre')).not.toBeInTheDocument()
  })
})
