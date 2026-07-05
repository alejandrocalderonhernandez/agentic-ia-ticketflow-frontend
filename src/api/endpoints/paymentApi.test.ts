import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { Mock } from 'vitest'
import { httpClient } from '../httpClient'
import { processPayment } from './paymentApi'
import type { ProcessPaymentResponse } from './paymentApi'

vi.mock('../httpClient', () => ({
  httpClient: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}))

function errorWithResponse(status: number, data: unknown) {
  return {
    isAxiosError: true,
    message: `Request failed with status code ${status}`,
    response: { status, statusText: 'Error', data, headers: {}, config: {} },
  }
}

describe('paymentApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('processPayment', () => {
    it('debería llamar a POST /payment/process con el body { method: "card" } y retornar response.data', async () => {
      // Given: httpClient.post resuelve con un pago aprobado (SpecHttp.md §5.7, caso 90%)
      const responseData: ProcessPaymentResponse = {
        transactionId: 'txn-583921',
        status: 'approved',
        message: 'Payment approved. You will receive a confirmation email.',
        processedAt: '2026-07-04T15:30:00.000Z',
      }
      ;(httpClient.post as Mock).mockResolvedValue({ data: responseData })

      // When: se invoca processPayment con method "card"
      const result = await processPayment({ method: 'card' })

      // Then: se llamó a httpClient.post con la url y el body exactos, y se retornó response.data
      expect(httpClient.post).toHaveBeenCalledWith('/payment/process', { method: 'card' })
      expect(result).toEqual(responseData)
    })

    it('debería llamar a POST /payment/process con el body { method: "paypal" } cuando se elige paypal', async () => {
      // Given: httpClient.post resuelve con un pago aprobado vía paypal
      const responseData: ProcessPaymentResponse = {
        transactionId: 'txn-100002',
        status: 'approved',
        message: 'Payment approved. You will receive a confirmation email.',
        processedAt: '2026-07-04T16:00:00.000Z',
      }
      ;(httpClient.post as Mock).mockResolvedValue({ data: responseData })

      // When: se invoca processPayment con method "paypal"
      const result = await processPayment({ method: 'paypal' })

      // Then: el body enviado refleja exactamente el método elegido
      expect(httpClient.post).toHaveBeenCalledWith('/payment/process', { method: 'paypal' })
      expect(result).toEqual(responseData)
    })

    it('debería propagar el error 400 VALIDATION_ERROR cuando el method no es válido', async () => {
      // Given: el backend responde 400 porque method no es "card" ni "paypal"
      const error = errorWithResponse(400, {
        error: 'VALIDATION_ERROR',
        message: 'method must be card or paypal',
      })
      ;(httpClient.post as Mock).mockRejectedValue(error)

      // When/Then: processPayment propaga el error tal cual
      await expect(processPayment({ method: 'card' })).rejects.toBe(error)
    })

    it('debería propagar el error 401 UNAUTHORIZED cuando el token es inválido o falta', async () => {
      // Given: el backend responde 401
      const error = errorWithResponse(401, {
        error: 'UNAUTHORIZED',
        message: 'Invalid or missing token',
      })
      ;(httpClient.post as Mock).mockRejectedValue(error)

      // When/Then: processPayment propaga el error tal cual
      await expect(processPayment({ method: 'card' })).rejects.toBe(error)
    })

    it('debería propagar el error 402 PAYMENT_DECLINED sin manejarlo, para que el componente de payment lo resuelva localmente', async () => {
      // Given: el backend simula un rechazo de pago (10% de los casos, SpecHttp.md §5.7)
      const error = errorWithResponse(402, {
        error: 'PAYMENT_DECLINED',
        message: 'Your payment was declined. Please try again.',
      })
      ;(httpClient.post as Mock).mockRejectedValue(error)

      // When/Then: el endpoint module no intercepta el 402, lo propaga tal cual
      await expect(processPayment({ method: 'card' })).rejects.toBe(error)
    })
  })
})
