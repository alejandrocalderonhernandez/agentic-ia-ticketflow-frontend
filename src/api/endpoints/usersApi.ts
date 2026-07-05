/**
 * Endpoint de usuario: /users/me.
 *
 * Contrato exacto según SpecHttp.md §5.4.
 */
import { httpClient } from '../httpClient'

export interface CurrentUser {
  id: string
  name: string
  lastname: string
  email: string
  phone: string
}

/**
 * `GET /users/me` — Protegido (Bearer token vía interceptor).
 */
export async function getCurrentUser(): Promise<CurrentUser> {
  const response = await httpClient.get<CurrentUser>('/users/me')
  return response.data
}
