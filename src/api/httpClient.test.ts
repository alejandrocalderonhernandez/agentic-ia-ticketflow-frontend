import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import axios, { AxiosHeaders } from 'axios'
import type { AxiosError, InternalAxiosRequestConfig } from 'axios'
import * as toastModule from '../shared/components/toastPlaceholder'
import { httpClient, AUTH_TOKEN_STORAGE_KEY } from './httpClient'

/**
 * Los interceptores `attachAuthToken` y `handleResponseError` no se exportan
 * (son detalle de implementación de httpClient.ts), pero Axios los expone
 * de forma estable dentro de `interceptors.<tipo>.handlers`. Accedemos a
 * ellos así para testear la lógica real registrada en la instancia, sin
 * modificar el código de producción ni golpear el backend.
 */
const requestInterceptor = (
  httpClient.interceptors.request as unknown as {
    handlers: Array<{ fulfilled: (config: InternalAxiosRequestConfig) => InternalAxiosRequestConfig }>
  }
).handlers[0].fulfilled

const responseErrorInterceptor = (
  httpClient.interceptors.response as unknown as {
    handlers: Array<{ rejected: (error: AxiosError) => Promise<never> }>
  }
).handlers[0].rejected

function buildRequestConfig(): InternalAxiosRequestConfig {
  return {
    headers: new AxiosHeaders(),
    url: '/events',
    method: 'get',
  } as InternalAxiosRequestConfig
}

function buildAxiosErrorWithStatus(status: number | undefined): AxiosError {
  return {
    isAxiosError: true,
    name: 'AxiosError',
    message: `Request failed with status code ${status}`,
    config: undefined,
    toJSON: () => ({}),
    response: status
      ? {
          status,
          statusText: 'Error',
          data: null,
          headers: {},
          config: {} as never,
        }
      : undefined,
  } as AxiosError
}

/**
 * Construye un AxiosError con `config.method`/`config.url` explícitos, para
 * poder simular tanto la request de login (excepción del interceptor) como
 * cualquier otra request protegida que sí debe disparar el manejo global de 401.
 */
function buildAxiosErrorForRequest(
  status: number,
  method: string,
  url: string,
  data: unknown = null,
): AxiosError {
  return {
    isAxiosError: true,
    name: 'AxiosError',
    message: `Request failed with status code ${status}`,
    config: { method, url } as InternalAxiosRequestConfig,
    toJSON: () => ({}),
    response: {
      status,
      statusText: 'Error',
      data,
      headers: {},
      config: {} as never,
    },
  } as AxiosError
}

describe('httpClient — instancia de Axios', () => {
  it('debería crear la instancia usando baseURL y timeout provenientes de config/env', () => {
    // Given/When: la instancia httpClient ya fue creada al importar el módulo
    // Then: defaults de axios reflejan baseURL y timeout configurados
    expect(httpClient.defaults.baseURL).toBe('http://localhost:3000')
    expect(httpClient.defaults.timeout).toBe(10000)
  })

  it('debería configurar el header Content-Type como application/json por defecto', () => {
    // Given/When: la instancia httpClient ya fue creada
    // Then: el header por defecto Content-Type es application/json
    const headers = httpClient.defaults.headers as unknown as Record<string, unknown>
    expect(headers['Content-Type']).toBe('application/json')
  })

  it('debería exportar AUTH_TOKEN_STORAGE_KEY con el valor esperado para localStorage', () => {
    // Given/When/Then: la key exportada coincide con la usada por los interceptores
    expect(AUTH_TOKEN_STORAGE_KEY).toBe('ticketflow_auth_token')
  })
})

describe('attachAuthToken (interceptor de request)', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('debería adjuntar el header Authorization con Bearer token cuando existe un token en localStorage', () => {
    // Given: un token válido guardado en localStorage
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'abc123')
    const config = buildRequestConfig()

    // When: el interceptor de request procesa la config saliente
    const result = requestInterceptor(config)

    // Then: el header Authorization contiene el Bearer token
    expect(result.headers.get('Authorization')).toBe('Bearer abc123')
  })

  it('debería retornar la config sin header Authorization cuando no existe token en localStorage', () => {
    // Given: localStorage sin ningún token guardado
    const config = buildRequestConfig()

    // When: el interceptor de request procesa la config saliente
    const result = requestInterceptor(config)

    // Then: no se agrega el header Authorization
    expect(result.headers.get('Authorization')).toBeUndefined()
  })

  it('debería retornar la misma instancia de config recibida (no crea una nueva)', () => {
    // Given: una config de request arbitraria sin token
    const config = buildRequestConfig()

    // When: el interceptor procesa la config
    const result = requestInterceptor(config)

    // Then: la referencia retornada es la misma que la recibida
    expect(result).toBe(config)
  })

  it('debería no adjuntar Authorization cuando el token guardado es un string vacío', () => {
    // Given: localStorage con el token seteado como string vacío (valor falsy)
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, '')
    const config = buildRequestConfig()

    // When: el interceptor procesa la config
    const result = requestInterceptor(config)

    // Then: no se agrega el header Authorization porque el token es falsy
    expect(result.headers.get('Authorization')).toBeUndefined()
  })
})

describe('handleResponseError (interceptor de response)', () => {
  const originalLocation = window.location

  beforeEach(() => {
    localStorage.clear()
    // Given (compartido): se reemplaza window.location para poder aserir la redirección sin navegar realmente
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: { ...originalLocation, href: 'http://localhost:5173/home' },
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: originalLocation,
    })
  })

  it('debería limpiar el token de localStorage y redirigir a /login cuando la respuesta es 401', async () => {
    // Given: un token existente en localStorage y un error 401
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'token-expirado')
    const error = buildAxiosErrorWithStatus(401)

    // When: el interceptor de response maneja el error
    await expect(responseErrorInterceptor(error)).rejects.toBe(error)

    // Then: el token fue removido y se redirigió a /login
    expect(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull()
    expect(window.location.href).toBe('/login')
  })

  it('debería mostrar un toast de "sin permiso" cuando la respuesta es 403, sin tocar el token', async () => {
    // Given: un token existente y un error 403
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'token-valido')
    const toastSpy = vi.spyOn(toastModule, 'showToastPlaceholder').mockImplementation(() => undefined)
    const error = buildAxiosErrorWithStatus(403)

    // When: el interceptor de response maneja el error
    await expect(responseErrorInterceptor(error)).rejects.toBe(error)

    // Then: se notifica mediante el toast placeholder y el token permanece intacto
    expect(toastSpy).toHaveBeenCalledWith('No tienes permiso para realizar esta acción')
    expect(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBe('token-valido')
  })

  it('debería mostrar un toast de error inesperado cuando la respuesta es 500', async () => {
    // Given: un error 500 del backend
    const toastSpy = vi.spyOn(toastModule, 'showToastPlaceholder').mockImplementation(() => undefined)
    const error = buildAxiosErrorWithStatus(500)

    // When: el interceptor de response maneja el error
    await expect(responseErrorInterceptor(error)).rejects.toBe(error)

    // Then: se notifica el error inesperado vía toast
    expect(toastSpy).toHaveBeenCalledWith('Ocurrió un error inesperado. Intenta nuevamente.')
  })

  it('debería propagar el error sin tocar localStorage ni mostrar toast cuando el status es 402 (pago)', async () => {
    // Given: un error 402 (pago rechazado), manejado localmente por PaymentForm
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'token-valido')
    const toastSpy = vi.spyOn(toastModule, 'showToastPlaceholder').mockImplementation(() => undefined)
    const error = buildAxiosErrorWithStatus(402)

    // When: el interceptor de response maneja el error
    await expect(responseErrorInterceptor(error)).rejects.toBe(error)

    // Then: no hay side-effects — el error simplemente se propaga
    expect(toastSpy).not.toHaveBeenCalled()
    expect(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBe('token-valido')
    expect(window.location.href).toBe('http://localhost:5173/home')
  })

  it('debería propagar el error sin side-effects cuando no hay respuesta del servidor (error de red)', async () => {
    // Given: un error de Axios sin response (timeout / network error)
    const toastSpy = vi.spyOn(toastModule, 'showToastPlaceholder').mockImplementation(() => undefined)
    const error = buildAxiosErrorWithStatus(undefined)

    // When: el interceptor de response maneja el error
    await expect(responseErrorInterceptor(error)).rejects.toBe(error)

    // Then: no se dispara ningún side-effect de status conocido
    expect(toastSpy).not.toHaveBeenCalled()
    expect(window.location.href).toBe('http://localhost:5173/home')
  })

  it('debería propagar el 401 de POST /auth/login tal cual (INVALID_CREDENTIALS), sin limpiar el token ni redirigir', async () => {
    // Given: un token existente y un 401 originado específicamente en POST /auth/login
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'token-valido')
    const error = buildAxiosErrorForRequest(401, 'post', '/auth/login', {
      error: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password',
    })

    // When: el interceptor de response maneja el error
    const rejection = expect(responseErrorInterceptor(error)).rejects.toBe(error)
    await rejection

    // Then: el error de negocio se propaga sin efectos secundarios de sesión
    expect(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBe('token-valido')
    expect(window.location.href).toBe('http://localhost:5173/home')
  })

  it('debería limpiar el token y redirigir cuando el 401 ocurre en una request protegida distinta de POST /auth/login', async () => {
    // Given: un token existente y un 401 en una request protegida (ej. GET /users/me)
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'token-expirado')
    const error = buildAxiosErrorForRequest(401, 'get', '/users/me', {
      error: 'UNAUTHORIZED',
      message: 'Invalid or missing token',
    })

    // When: el interceptor de response maneja el error
    await expect(responseErrorInterceptor(error)).rejects.toBe(error)

    // Then: se limpia el token y se redirige a /login, como cualquier otro 401 no exceptuado
    expect(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull()
    expect(window.location.href).toBe('/login')
  })

  it('debería limpiar el token y redirigir cuando el 401 ocurre en GET /auth/login (la excepción solo aplica al método POST)', async () => {
    // Given: un token existente y un 401 en /auth/login pero con método GET, no POST
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'token-expirado')
    const error = buildAxiosErrorForRequest(401, 'get', '/auth/login')

    // When: el interceptor de response maneja el error
    await expect(responseErrorInterceptor(error)).rejects.toBe(error)

    // Then: al no ser exactamente POST /auth/login, se aplica el manejo global de 401
    expect(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull()
    expect(window.location.href).toBe('/login')
  })
})

describe('httpClient — registro de interceptores', () => {
  it('debería usar la instancia de axios como fuente del cliente HTTP centralizado', () => {
    // Given/When/Then: httpClient es una instancia real de Axios (no un mock ad-hoc)
    expect(typeof httpClient.get).toBe('function')
    expect(typeof httpClient.post).toBe('function')
    expect(httpClient.interceptors).toBeDefined()
  })

  it('debería estar basado en la misma librería axios importada en el test', () => {
    // Given/When/Then: comprobación de que no se sustituyó la implementación de axios
    expect(httpClient.request).toBeInstanceOf(Function)
    expect(axios.isAxiosError).toBeInstanceOf(Function)
  })
})
