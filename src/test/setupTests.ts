import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

/**
 * Limpieza automática del DOM entre tests que usan `render()` de
 * @testing-library/react (ProtectedRoute, HomePage, etc.). Sin esto, el
 * árbol renderizado por un test queda montado y "contamina" las
 * aserciones de los tests siguientes.
 */
afterEach(() => {
  cleanup()
})
