/**
 * Paso 1 del Purchase Flow — Seleccionar Evento (SpecPurchase.md §1, §3, §4).
 *
 * Componente de UI puro: la carga de eventos (`GET /events`) vive en
 * `useEventSelector`, y la mutación del slice `purchase` se hace vía
 * `usePurchase().setSelectedEvent` — este componente no contiene regla de
 * negocio propia. El botón Next permanece deshabilitado hasta que
 * `selectedEvent` no sea nulo (guarda de salida del Paso 1).
 */
import { usePurchase } from '../providers/PurchaseProvider'
import { useEventSelector } from '../hooks/useEventSelector'
import type { Event } from '../../../api/endpoints/eventsApi'
import './EventSelector.css'

interface EventSelectorProps {
  onNext: () => void
}

function EventSelector({ onNext }: EventSelectorProps) {
  const { selectedEvent, setSelectedEvent } = usePurchase()
  const { events, isLoading, error } = useEventSelector()

  function handleSelect(event: Event) {
    setSelectedEvent(event)
  }

  const canGoNext = selectedEvent !== null

  return (
    <section className="event-selector">
      <h2>Selecciona un evento</h2>

      {isLoading && <p className="event-selector-status">Cargando eventos...</p>}
      {error && (
        <p role="alert" className="event-selector-status event-selector-error">
          {error}
        </p>
      )}

      {!isLoading && !error && (
        <div className="event-selector-grid">
          {events.map((event) => {
            const isSelected = selectedEvent?.id === event.id

            return (
              <button
                type="button"
                key={event.id}
                onClick={() => handleSelect(event)}
                aria-pressed={isSelected}
                className={
                  isSelected
                    ? 'event-card event-card-selected'
                    : 'event-card'
                }
              >
                <img
                  src={event.imageUrl}
                  alt={event.name}
                  loading="lazy"
                  className="event-card-image"
                />
                <div className="event-card-body">
                  <h3 className="event-card-name">{event.name}</h3>
                  <p className="event-card-detail">
                    {event.date} · {event.time}
                  </p>
                  <p className="event-card-detail">{event.location}</p>
                  <p className="event-card-price">
                    {event.currency} {event.basePrice}
                  </p>
                </div>
              </button>
            )
          })}
        </div>
      )}

      <div className="purchase-step-actions">
        <button
          type="button"
          className="purchase-next-button"
          disabled={!canGoNext}
          onClick={onNext}
        >
          Next
        </button>
      </div>
    </section>
  )
}

export default EventSelector
