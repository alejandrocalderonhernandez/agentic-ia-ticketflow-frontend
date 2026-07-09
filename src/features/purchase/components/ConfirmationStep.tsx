/**
 * Paso 5 del Purchase Flow — Confirmation (SpecPurchase.md §1, §6.3;
 * Context.md §5.4).
 *
 * Componente de UI puro: los datos mostrados vienen directo de
 * `paymentResult` (respuesta ya guardada de `POST /bookings`, sin fetch
 * adicional) y la única regla de negocio del paso (navegación de "View my
 * tickets" y reinicio del slice en "Buy another") vive en
 * `useConfirmationStep`.
 */
import { Ticket, RefreshCw } from 'lucide-react'
import { useConfirmationStep } from '../hooks/useConfirmationStep'
import ConfettiBurst from './ConfettiBurst'
import './ConfirmationStep.css'

interface ConfirmationStepProps {
  /** Provisto por `PurchaseStepper`: vuelve al Paso 1 tras el reinicio del slice. */
  onBuyAnother: () => void
}

/**
 * Ícono de éxito "dibujándose" (SpecUI.md §11) — SVG con
 * `stroke-dasharray`/`stroke-dashoffset` animado en vez de un glifo
 * estático. Puramente decorativo/presentacional.
 */
function SuccessIcon() {
  return (
    <svg
      className="confirmation-icon-svg"
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label="Reservación confirmada"
    >
      <circle
        className="confirmation-icon-circle"
        cx="32"
        cy="32"
        r="28"
        stroke="var(--color-aurora-green)"
        strokeWidth="4"
      />
      <path
        className="confirmation-icon-check"
        d="M19 33.5L27.5 42L45 22"
        stroke="var(--color-aurora-green)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ConfirmationStep({ onBuyAnother }: ConfirmationStepProps) {
  const { paymentResult, handleViewTickets, handleBuyAnother } =
    useConfirmationStep({ onBuyAnother })

  // Paso terminal (SpecPurchase.md §1): solo se alcanza con paymentResult
  // ya establecido — sin ese dato no hay nada que confirmar.
  if (!paymentResult) {
    return null
  }

  return (
    <section className="confirmation-step">
      {/* Confeti (SpecUI.md §11.1): una sola vez por booking confirmado,
          siempre detrás del contenido (ver z-index en ConfirmationStep.css). */}
      <ConfettiBurst triggerKey={paymentResult.id} />

      <div className="confirmation-icon" aria-hidden="true">
        <SuccessIcon />
      </div>
      <h2 className="confirmation-heading">¡Reservación confirmada!</h2>
      <p className="confirmation-booking-id" data-testid="confirmation-booking-id">
        <code>{paymentResult.id}</code>
      </p>
      <p className="confirmation-email-message">
        Tus tickets se enviarán a {paymentResult.contactEmail}
      </p>

      <div className="confirmation-summary" data-testid="confirmation-summary">
        <p className="confirmation-summary-line confirmation-summary-event">
          {paymentResult.eventName}
        </p>
        <p className="confirmation-summary-line">
          {paymentResult.eventDate} · {paymentResult.eventTime}
        </p>
        <p className="confirmation-summary-line">
          Fila {paymentResult.row} · Columna {paymentResult.col} ·{' '}
          {paymentResult.zone}
        </p>
        <p className="confirmation-summary-line confirmation-summary-total">
          Total: {paymentResult.currency} {paymentResult.total.toFixed(2)}
        </p>
      </div>

      <div className="confirmation-actions">
        <button
          type="button"
          className="purchase-back-button"
          onClick={handleViewTickets}
          data-testid="confirmation-view-tickets-button"
        >
          <Ticket aria-hidden="true" />
          View my tickets
        </button>
        <button
          type="button"
          className="purchase-next-button btn-primary"
          onClick={handleBuyAnother}
          data-testid="confirmation-buy-another-button"
        >
          <RefreshCw aria-hidden="true" />
          Buy another
        </button>
      </div>
    </section>
  )
}

export default ConfirmationStep
