/**
 * Endpoints de autenticación: /auth/login, /auth/logout.
 *
 * Contrato exacto según SpecHttp.md §5.2 y §5.3.
 */
import { httpClient } from '../httpClient'

export interface LoginRequest {
  email: string
  password: string
}

export interface AuthUser {
  id: string
  name: string
  lastname: string
  email: string
  phone: string
}

export interface LoginResponse {
  token: string
  user: AuthUser
}

export interface LogoutResponse {
  message: string
}

/**
 * `POST /auth/login` — Público.
 * No guarda el token; eso es responsabilidad del llamador (ver SpecHttp.md §5.2:
 * "el componente de login llama a saveToken(response.data.token)").
 */
export async function login(payload: LoginRequest): Promise<LoginResponse> {
  const response = await httpClient.post<LoginResponse>('/auth/login', payload)
  return response.data
}

/**
 * `POST /auth/logout` — Protegido (Bearer token vía interceptor).
 * No limpia el token; eso es responsabilidad del llamador (ver SpecHttp.md §5.3:
 * "el componente de logout llama a clearToken()").
 */
export async function logout(): Promise<LogoutResponse> {
  const response = await httpClient.post<LogoutResponse>('/auth/logout')
  return response.data
}
