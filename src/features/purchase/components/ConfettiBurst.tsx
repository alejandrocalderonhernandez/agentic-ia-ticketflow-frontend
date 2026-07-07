/**
 * Confeti de confirmación de compra (SpecUI.md §11.1) — puramente visual,
 * CSS nativo (`@keyframes` + `transform`/`opacity`), sin ninguna librería.
 *
 * Se dispara una sola vez por cada `triggerKey` distinto (en la práctica,
 * el `id` del booking recién confirmado — ver `ConfirmationStep.tsx`): al
 * cambiar `triggerKey`, el `key` en el elemento raíz fuerza un remount que
 * reinicia las animaciones de cada pieza, sin loops ni repeticiones
 * mientras el usuario permanece en el Paso 5 con el mismo booking.
 *
 * Siempre detrás del contenido principal (z-index negativo dentro de un
 * contenedor posicionado, ver `.confetti-burst` en ConfirmationStep.css) —
 * nunca tapa el número de reservación, el resumen ni los botones.
 */
import { useMemo } from 'react'

const CONFETTI_COLORS = [
  'var(--color-aurora-orange)',
  'var(--color-aurora-red)',
  'var(--color-aurora-yellow)',
  'var(--color-aurora-green)',
  'var(--color-aurora-purple)',
]

const PIECE_COUNT = 42

interface ConfettiPiece {
  id: number
  left: number
  delay: number
  duration: number
  color: string
  drift: number
  rotation: number
}

interface ConfettiBurstProps {
  /** Identifica de forma única la confirmación que dispara el confeti. */
  triggerKey: string
}

function buildPieces(): ConfettiPiece[] {
  return Array.from({ length: PIECE_COUNT }, (_, index) => ({
    id: index,
    left: Math.random() * 100,
    delay: Math.random() * 0.4,
    duration: 2 + Math.random() * 1,
    color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
    drift: (Math.random() - 0.5) * 160,
    rotation: Math.random() * 360 + 180,
  }))
}

function ConfettiBurst({ triggerKey }: ConfettiBurstProps) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const pieces = useMemo(buildPieces, [triggerKey])

  return (
    <div className="confetti-burst" key={triggerKey} aria-hidden="true">
      {pieces.map((piece) => (
        <span
          key={piece.id}
          className="confetti-piece"
          style={
            {
              left: `${piece.left}%`,
              backgroundColor: piece.color,
              animationDelay: `${piece.delay}s`,
              animationDuration: `${piece.duration}s`,
              '--confetti-drift': `${piece.drift}px`,
              '--confetti-rotation': `${piece.rotation}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}

export default ConfettiBurst
