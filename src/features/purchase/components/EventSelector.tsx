/**
 * Paso 1 del Purchase Flow — Seleccionar Evento (SpecPurchase.md §1, §3, §4).
 *
 * Componente de UI puro: la carga paginada de eventos (`GET
 * /events/paginated`, FIX-1) vive en `useEventSelector`, y la mutación del
 * slice `purchase` se hace vía
 * `usePurchase().setSelectedEvent` — este componente no contiene regla de
 * negocio propia. El botón Next permanece deshabilitado hasta que
 * `selectedEvent` no sea nulo (guarda de salida del Paso 1).
 */
import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { usePurchase } from '../providers/PurchaseProvider'
import { useEventSelector } from '../hooks/useEventSelector'
import EventsPagination from './EventsPagination'
import type { Event } from '../../../api/endpoints/eventsApi'
import './EventSelector.css'

interface EventSelectorProps {
  onNext: () => void
}

/**
 * Imagen de la event card con shimmer de carga + fade-in (SpecUI.md §4):
 * puramente presentacional — el único estado que maneja es "esta imagen ya
 * cargó" para alternar la clase de shimmer por la de fade-in, no hay
 * ninguna regla de negocio aquí.
 */
function EventCardImage({ src, alt }: { src: string; alt: string }) {
  const [isLoaded, setIsLoaded] = useState(false)

  return (
    <div className="event-card-image-wrap">
      {!isLoaded && (
        <div className="event-card-image-shimmer glass-shimmer" aria-hidden="true" />
      )}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        className={
          isLoaded
            ? 'event-card-image event-card-image-loaded'
            : 'event-card-image'
        }
        onLoad={() => setIsLoaded(true)}
      />
    </div>
  )
}

function EventSelector({ onNext }: EventSelectorProps) {
  const { selectedEvent, setSelectedEvent } = usePurchase()
  const { events, isLoading, error, page, totalPages, setPage } = useEventSelector()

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
                data-testid={`event-selector-card-${event.id}-button`}
              >
                <EventCardImage src={event.imageUrl} alt={event.name} />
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

      {!isLoading && !error && (
        <EventsPagination page={page} totalPages={totalPages} onPageChange={setPage} />
      )}

      <div className="purchase-step-actions">
        <button
          type="button"
          className="purchase-next-button btn-primary"
          disabled={!canGoNext}
          onClick={onNext}
          data-testid="event-selector-next-button"
        >
          Next
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
    </section>
  )
}

export default EventSelector
