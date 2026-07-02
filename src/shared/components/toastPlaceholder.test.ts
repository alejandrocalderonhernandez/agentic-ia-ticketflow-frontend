import { describe, it, expect, vi, afterEach } from 'vitest'
import { showToastPlaceholder } from './toastPlaceholder'

describe('showToastPlaceholder', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('debería loguear el mensaje en consola con el prefijo [toast] cuando recibe un mensaje no vacío', () => {
    // Given: un mensaje válido y un spy sobre console.warn
    const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const message = 'No tienes permiso para realizar esta acción'

    // When: se invoca showToastPlaceholder con ese mensaje
    showToastPlaceholder(message)

    // Then: console.warn fue llamado una vez con el mensaje prefijado
    expect(consoleWarnSpy).toHaveBeenCalledTimes(1)
    expect(consoleWarnSpy).toHaveBeenCalledWith(`[toast] ${message}`)
  })

  it('debería loguear el mensaje con el prefijo [toast] incluso cuando el mensaje es un string vacío', () => {
    // Given: un mensaje vacío y un spy sobre console.warn
    const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    // When: se invoca showToastPlaceholder con un string vacío
    showToastPlaceholder('')

    // Then: console.warn se llama igualmente con el prefijo y el string vacío
    expect(consoleWarnSpy).toHaveBeenCalledTimes(1)
    expect(consoleWarnSpy).toHaveBeenCalledWith('[toast] ')
  })

  it('debería retornar undefined ya que la función no produce ningún valor', () => {
    // Given: un spy que evita el ruido en consola durante el test
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    // When: se invoca showToastPlaceholder
    const result = showToastPlaceholder('mensaje cualquiera')

    // Then: el valor de retorno es undefined (función void)
    expect(result).toBeUndefined()
  })
})
