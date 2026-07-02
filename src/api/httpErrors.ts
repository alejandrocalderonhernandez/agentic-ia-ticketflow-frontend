import type { AxiosError } from 'axios'

/**
 * Forma normalizada de un error HTTP dentro de la aplicación.
 * Toda la capa de acceso a datos (api/, features/*\/hooks) debe trabajar
 * con esta forma en lugar de acoplarse directamente a AxiosError.
 */
export interface NormalizedHttpError {
  status: number | null
  message: string
  data: unknown
}

/**
 * Normaliza un error de Axios (o desconocido) a NormalizedHttpError.
 * No contiene lógica de UI (toasts, redirecciones) — eso vive en los
 * interceptores de httpClient.ts o en los hooks de cada feature.
 */
// TODO UNIT TEST
export function normalizeHttpError(error: unknown): NormalizedHttpError {
  const axiosError = error as AxiosError

  if (axiosError?.isAxiosError) {
    return {
      status: axiosError.response?.status ?? null,
      message: axiosError.message,
      data: axiosError.response?.data ?? null,
    }
  }

  return {
    status: null,
    message: error instanceof Error ? error.message : 'Error desconocido',
    data: null,
  }
}
