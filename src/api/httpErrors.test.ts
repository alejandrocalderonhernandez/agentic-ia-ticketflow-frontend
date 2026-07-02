import { describe, it, expect } from 'vitest'
import type { AxiosError } from 'axios'
import { normalizeHttpError } from './httpErrors'

/**
 * Construye un AxiosError mínimo simulado (sin dependencias del backend real).
 */
function buildAxiosError(overrides: Partial<AxiosError> = {}): AxiosError {
  return {
    isAxiosError: true,
    name: 'AxiosError',
    message: 'Request failed',
    config: undefined,
    toJSON: () => ({}),
    ...overrides,
  } as AxiosError
}

describe('normalizeHttpError', () => {
  it('debería normalizar un AxiosError con response a un objeto con status, message y data', () => {
    // Given: un AxiosError con una respuesta HTTP 404 y un body de error
    const axiosError = buildAxiosError({
      message: 'Request failed with status code 404',
      response: {
        status: 404,
        statusText: 'Not Found',
        data: { error: 'Recurso no encontrado' },
        headers: {},
        config: {} as never,
      },
    })

    // When: se normaliza el error
    const result = normalizeHttpError(axiosError)

    // Then: el resultado contiene el status, message y data extraídos de la respuesta
    expect(result).toEqual({
      status: 404,
      message: 'Request failed with status code 404',
      data: { error: 'Recurso no encontrado' },
    })
  })

  it('debería normalizar un AxiosError sin response (error de red) con status null y data null', () => {
    // Given: un AxiosError sin propiedad response (p. ej. timeout o error de red)
    const axiosError = buildAxiosError({
      message: 'Network Error',
      response: undefined,
    })

    // When: se normaliza el error
    const result = normalizeHttpError(axiosError)

    // Then: status y data son null, pero el message se preserva
    expect(result).toEqual({
      status: null,
      message: 'Network Error',
      data: null,
    })
  })

  it('debería asignar data null cuando la response existe pero no trae body', () => {
    // Given: un AxiosError con response pero sin data (undefined)
    const axiosError = buildAxiosError({
      message: 'Request failed with status code 500',
      response: {
        status: 500,
        statusText: 'Internal Server Error',
        data: undefined,
        headers: {},
        config: {} as never,
      },
    })

    // When: se normaliza el error
    const result = normalizeHttpError(axiosError)

    // Then: data cae al valor por defecto null
    expect(result).toEqual({
      status: 500,
      message: 'Request failed with status code 500',
      data: null,
    })
  })

  it('debería normalizar un Error nativo (no Axios) usando su message y status/data en null', () => {
    // Given: un Error de JavaScript estándar, no proveniente de Axios
    const nativeError = new Error('Algo salió mal en el código')

    // When: se normaliza el error
    const result = normalizeHttpError(nativeError)

    // Then: se usa el message del Error, status y data quedan en null
    expect(result).toEqual({
      status: null,
      message: 'Algo salió mal en el código',
      data: null,
    })
  })

  it('debería normalizar un valor desconocido (no Error, no AxiosError) con mensaje genérico', () => {
    // Given: un valor arrojado que no es instancia de Error ni AxiosError (ej. un string)
    const unknownValue = 'esto no es un error real'

    // When: se normaliza el valor
    const result = normalizeHttpError(unknownValue)

    // Then: se usa el mensaje genérico "Error desconocido" y status/data en null
    expect(result).toEqual({
      status: null,
      message: 'Error desconocido',
      data: null,
    })
  })

  it('debería normalizar null como error desconocido sin lanzar excepción', () => {
    // Given: un valor null lanzado/pasado como error
    const unknownValue = null

    // When: se normaliza el valor
    const result = normalizeHttpError(unknownValue)

    // Then: no lanza excepción y retorna la forma por defecto de error desconocido
    expect(result).toEqual({
      status: null,
      message: 'Error desconocido',
      data: null,
    })
  })

  it('debería normalizar undefined como error desconocido sin lanzar excepción', () => {
    // Given: un valor undefined lanzado/pasado como error
    const unknownValue = undefined

    // When: se normaliza el valor
    const result = normalizeHttpError(unknownValue)

    // Then: no lanza excepción y retorna la forma por defecto de error desconocido
    expect(result).toEqual({
      status: null,
      message: 'Error desconocido',
      data: null,
    })
  })
})
