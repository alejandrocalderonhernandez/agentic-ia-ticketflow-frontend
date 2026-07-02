import axios from 'axios'
import type { AxiosError, InternalAxiosRequestConfig } from 'axios'
import { env } from '../config/env'
import { showToastPlaceholder } from '../shared/components/toastPlaceholder'

/**
 * Clave usada para persistir el token de autenticación en localStorage.
 * Ver CLAUDE.md — Stack: "Token storage: localStorage".
 */
export const AUTH_TOKEN_STORAGE_KEY = 'ticketflow_auth_token'

/**
 * Instancia única y centralizada de Axios (SpecProject.md §1).
 * Toda llamada HTTP de la aplicación debe pasar por este cliente.
 */
export const httpClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: env.apiTimeoutMs,
  headers: {
    'Content-Type': 'application/json',
  },
})

/**
 * Request interceptor — adjunta el Bearer token (si existe) a cada
 * request saliente, leyéndolo desde localStorage (Context.md §7.1).
 */
// TODO UNIT TEST
function attachAuthToken(
  config: InternalAxiosRequestConfig,
): InternalAxiosRequestConfig {
  const token = localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)

  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }

  return config
}

httpClient.interceptors.request.use(attachAuthToken)

/**
 * Response interceptor — manejo global de errores (Context.md §7.1/§7.3):
 * - 401: limpia el token y redirige a /login.
 * - 403: notifica al usuario que no tiene permiso (toast placeholder).
 * - 500: notifica un error inesperado (toast placeholder).
 * - 402 (pago) y el resto de los códigos se propagan para manejo local
 *   en el componente/hook que hizo la llamada (ej. PaymentForm).
 */
// TODO UNIT TEST
function handleResponseError(error: AxiosError): Promise<never> {
  const status = error.response?.status

  if (status === 401) {
    localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
    if (typeof window !== 'undefined') {
      window.location.href = '/login'
    }
  } else if (status === 403) {
    showToastPlaceholder('No tienes permiso para realizar esta acción')
  } else if (status === 500) {
    showToastPlaceholder('Ocurrió un error inesperado. Intenta nuevamente.')
  }

  return Promise.reject(error)
}

httpClient.interceptors.response.use((response) => response, handleResponseError)
