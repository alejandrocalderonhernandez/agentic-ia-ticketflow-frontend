/**
 * Endpoint de pago: /payment/process.
 *
 * Contrato exacto según SpecHttp.md §5.7 y §4 (aclaración de mecanismo de
 * idempotencia): el request body admite ÚNICAMENTE el campo `method`. No
 * agregar `simulated` ni ningún header de idempotencia — no existen en el
 * backend.
 */
import { httpClient } from '../httpClient'

export type PaymentMethod = 'card' | 'paypal'

export interface ProcessPaymentRequest {
  method: PaymentMethod
}

export interface ProcessPaymentResponse {
  transactionId: string
  status: string
  message: string
  processedAt: string
}

/**
 * `POST /payment/process` — Protegido.
 * El `402` (PAYMENT_DECLINED) no se maneja aquí ni en el interceptor
 * global — se propaga para manejo local en el componente de payment
 * (SpecHttp.md §3.2, §5.7).
 */
export async function processPayment(
  payload: ProcessPaymentRequest,
): Promise<ProcessPaymentResponse> {
  const response = await httpClient.post<ProcessPaymentResponse>(
    '/payment/process',
    payload,
  )
  return response.data
}
