/**
 * Variables de entorno de la aplicación.
 *
 * Todas las variables consumidas por el cliente deben tener el prefijo
 * VITE_ para que Vite las exponga en `import.meta.env` (ver .env.example).
 */

const DEFAULT_API_BASE_URL = 'http://localhost:3000'
const DEFAULT_API_TIMEOUT_MS = 10000

export const env = {
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? DEFAULT_API_BASE_URL,
  apiTimeoutMs: DEFAULT_API_TIMEOUT_MS,
} as const
