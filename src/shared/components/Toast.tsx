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
 * SpecUI.md §7.1: vidrio esmerilado + acento lateral de color según el
 * estado + glow sutil del mismo color + botón de cierre manual. Se
 * renderiza con `toast.custom()` para tener control total del markup (en
 * vez del `ToastBar` por defecto de la librería) — la entrada/salida
 * (fade + deslizamiento) sigue siendo manejada por `react-hot-toast`
 * internamente según `t.visible`, no se reescribe esa mecánica.
 *
 * Nota (SpecUI.md §7.2): el caso de pago rechazado (`PAYMENT_DECLINED`,
 * 402) NUNCA pasa por este módulo — se maneja íntegramente inline dentro
 * de `PaymentForm.tsx`/`usePaymentForm.ts`, como ya establecía
 * Context.md §7.1.
 *
 * `<AppToaster />` se monta una sola vez, en la raíz de la app
 * (`src/app/App.tsx`).
 */
import { Toaster, toast } from 'react-hot-toast'
import type { Toast as HotToast } from 'react-hot-toast'
import { CheckCircle2, AlertCircle, X } from 'lucide-react'
import './Toast.css'

type ToastTone = 'success' | 'error'

interface GlassToastProps {
  t: HotToast
  tone: ToastTone
  message: string
}

function GlassToast({ t, tone, message }: GlassToastProps) {
  const Icon = tone === 'success' ? CheckCircle2 : AlertCircle

  return (
    <div
      className={`app-toast app-toast-${tone}`}
      role="status"
      data-testid={`toast-${tone}-${t.id}`}
    >
      <Icon className="app-toast-icon" aria-hidden="true" />
      <span className="app-toast-message">{message}</span>
      <button
        type="button"
        className="app-toast-close"
        aria-label="Cerrar notificación"
        onClick={() => toast.dismiss(t.id)}
        data-testid={`toast-close-${t.id}-button`}
      >
        <X aria-hidden="true" />
      </button>
    </div>
  )
}

export const showToast = {
  success: (message: string) =>
    toast.custom((t) => <GlassToast t={t} tone="success" message={message} />),
  error: (message: string) =>
    toast.custom((t) => <GlassToast t={t} tone="error" message={message} />),
}

export function AppToaster() {
  return <Toaster position="top-right" gutter={12} />
}
