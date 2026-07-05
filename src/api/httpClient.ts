import axios from 'axios'
import type { AxiosError, InternalAxiosRequestConfig } from 'axios'
import { env } from '../config/env'
import { showToastPlaceholder } from '../shared/components/toastPlaceholder'
import { clearToken, getToken } from './tokenStorage'

export { AUTH_TOKEN_STORAGE_KEY } from './tokenStorage'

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
 * request saliente, leyéndolo desde el módulo de Token Storage
 * (SpecHttp.md §3.1).
 */
function attachAuthToken(
  config: InternalAxiosRequestConfig,
): InternalAxiosRequestConfig {
  const token = getToken()

  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }

  return config
}

httpClient.interceptors.request.use(attachAuthToken)

/**
 * Response interceptor — manejo global de errores (SpecHttp.md §3.2):
 * - 401: limpia el token y redirige a /login, EXCEPTO si la request que
 *   falló es `POST /auth/login` — ese 401 es INVALID_CREDENTIALS, un
 *   error de negocio que se propaga tal cual, sin clearToken ni redirect.
 * - 403: notifica al usuario que no tiene permiso (toast placeholder).
 * - 500: notifica un error inesperado (toast placeholder).
 * - 402 (pago) y el resto de los códigos se propagan para manejo local
 *   en el componente/hook que hizo la llamada (ej. PaymentForm).
 */
function handleResponseError(error: AxiosError): Promise<never> {
  const { response, config } = error
  const status = response?.status

  const isLoginRequest =
    config?.method === 'post' && config?.url === '/auth/login'

  if (status === 401 && !isLoginRequest) {
    clearToken()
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
