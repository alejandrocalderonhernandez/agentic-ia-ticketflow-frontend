import { describe, it, expect, beforeEach } from 'vitest'
import {
  AUTH_TOKEN_STORAGE_KEY,
  saveToken,
  getToken,
  clearToken,
  hasToken,
} from './tokenStorage'

describe('tokenStorage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  describe('saveToken', () => {
    it('debería guardar el token en localStorage bajo la key AUTH_TOKEN_STORAGE_KEY', () => {
      // Given: ningún token guardado previamente
      // When: se guarda un token
      saveToken('tok_550e8400-e29b-41d4-a716-446655440000')

      // Then: el valor queda persistido en localStorage bajo la key esperada
      expect(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBe(
        'tok_550e8400-e29b-41d4-a716-446655440000',
      )
    })

    it('debería sobrescribir un token existente cuando se guarda uno nuevo', () => {
      // Given: un token ya guardado
      saveToken('token-viejo')

      // When: se guarda un token distinto
      saveToken('token-nuevo')

      // Then: el valor persistido refleja el token más reciente
      expect(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBe('token-nuevo')
    })
  })

  describe('getToken', () => {
    it('debería retornar el token guardado cuando existe en localStorage', () => {
      // Given: un token guardado directamente en localStorage
      localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'abc123')

      // When: se obtiene el token
      const result = getToken()

      // Then: se retorna el valor persistido
      expect(result).toBe('abc123')
    })

    it('debería retornar null cuando no existe ningún token guardado', () => {
      // Given: localStorage vacío
      // When: se obtiene el token
      const result = getToken()

      // Then: se retorna null
      expect(result).toBeNull()
    })

    it('debería retornar null tras haber llamado a clearToken', () => {
      // Given: un token previamente guardado y luego limpiado
      saveToken('token-a-borrar')
      clearToken()

      // When: se intenta obtener el token
      const result = getToken()

      // Then: ya no existe, se retorna null
      expect(result).toBeNull()
    })
  })

  describe('clearToken', () => {
    it('debería eliminar el token persistido en localStorage', () => {
      // Given: un token guardado
      saveToken('token-a-eliminar')

      // When: se limpia el token
      clearToken()

      // Then: la key ya no existe en localStorage
      expect(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull()
    })

    it('no debería lanzar un error al limpiar cuando no había ningún token guardado', () => {
      // Given: localStorage vacío
      // When/Then: llamar a clearToken no lanza excepción
      expect(() => clearToken()).not.toThrow()
      expect(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull()
    })
  })

  describe('hasToken', () => {
    it('debería retornar true cuando existe un token guardado', () => {
      // Given: un token guardado
      saveToken('token-existente')

      // When: se verifica la existencia del token
      const result = hasToken()

      // Then: retorna true
      expect(result).toBe(true)
    })

    it('debería retornar false cuando no hay ningún token guardado', () => {
      // Given: localStorage vacío
      // When: se verifica la existencia del token
      const result = hasToken()

      // Then: retorna false
      expect(result).toBe(false)
    })

    it('debería retornar false luego de limpiar un token previamente existente', () => {
      // Given: un token guardado y luego eliminado
      saveToken('token-temporal')
      clearToken()

      // When: se verifica la existencia del token
      const result = hasToken()

      // Then: retorna false porque ya no existe
      expect(result).toBe(false)
    })

    it('debería retornar true cuando el token guardado es un string vacío (existe la key aunque el valor sea falsy)', () => {
      // Given: la key se guarda explícitamente con un string vacío
      localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, '')

      // When: se verifica la existencia del token
      const result = hasToken()

      // Then: hasToken se basa en !== null, por lo que un string vacío cuenta como "existe"
      expect(result).toBe(true)
    })
  })
})
