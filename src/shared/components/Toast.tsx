/**
 * Notificaciones tipo "toast" (FIX-2), sobre `react-hot-toast`.
 *
 * Reemplaza a `toastPlaceholder.ts` (TF-1): ese archivo documentaba
 * explícitamente que el componente Toast real "se implementará en un
 * ticket futuro" mientras los interceptores de `httpClient` usaban
 * `console.warn` para no fallar silenciosamente ante 403/500. Este módulo
 * es esa implementación — mismo punto de uso (`httpClient.ts`), ahora
 * también invocado desde los flujos de login, cancelación de bookings y
 * pago (FIX-2).
 *
 * `<AppToaster />` se monta una sola vez, en la raíz de la app
 * (`src/app/App.tsx`).
 */
import { Toaster, toast } from 'react-hot-toast'

export const showToast = {
  success: (message: string) => toast.success(message),
  error: (message: string) => toast.error(message),
}

export function AppToaster() {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        style: {
          background: 'var(--color-bg-medium)',
          color: 'var(--color-snow-2)',
          border: '1px solid var(--color-bg-lighter)',
        },
        success: { iconTheme: { primary: 'var(--color-aurora-green)', secondary: 'var(--color-bg-medium)' } },
        error: { iconTheme: { primary: 'var(--color-aurora-red)', secondary: 'var(--color-bg-medium)' } },
      }}
    />
  )
}
