/**
 * Placeholder temporal para notificaciones tipo "toast".
 *
 * TF-1 (configuración base) solo provee la infraestructura del cliente
 * HTTP. El componente Toast real (shared/components/Toast) y su Context
 * provider se implementarán en un ticket futuro. Mientras tanto, los
 * interceptores de httpClient usan este helper para no fallar
 * silenciosamente ante errores 403/500.
 */
// TODO UNIT TEST
export function showToastPlaceholder(message: string): void {
  console.warn(`[toast] ${message}`)
}
