/**
 * Módulo de Token Storage (SpecHttp.md §2).
 *
 * Interfaz de referencia fijada como contrato fijo: estos cuatro nombres
 * (`saveToken`, `getToken`, `clearToken`, `hasToken`) no deben redefinirse
 * en ningún otro Spec — futuros tickets (ej. TF-3/SpecAuth) los consumen
 * tal cual.
 *
 * Mecanismo de almacenamiento: `localStorage`, según CLAUDE.md — Stack:
 * "Token storage: localStorage".
 */

/**
 * Clave usada para persistir el token de autenticación en localStorage.
 * Única fuente de verdad para este string — no debe duplicarse en otros
 * archivos (ej. httpClient.ts la reexporta/importa desde aquí).
 */
export const AUTH_TOKEN_STORAGE_KEY = 'ticketflow_auth_token'

/**
 * Persiste el token de autenticación en localStorage.
 * Se usa tras un `200` de `POST /auth/login` (SpecHttp.md §2, §5.2).
 */
export function saveToken(token: string): void {
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token)
}

/**
 * Obtiene el token de autenticación persistido, o `null` si no existe.
 * Se usa en el request interceptor (SpecHttp.md §3.1).
 */
export function getToken(): string | null {
  return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
}

/**
 * Elimina el token de autenticación persistido.
 * Se usa en logout y en el response interceptor ante un `401` (SpecHttp.md §3.2).
 */
export function clearToken(): void {
  localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
}

/**
 * Indica si existe un token de autenticación persistido.
 * Se usa en Route Guards (fuera del alcance de este módulo).
 */
export function hasToken(): boolean {
  return getToken() !== null
}
