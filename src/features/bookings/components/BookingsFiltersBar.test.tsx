import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import BookingsFiltersBar from './BookingsFiltersBar'

/**
 * BookingsFiltersBar es un componente de UI puro (sin regla de negocio
 * propia — debounce, reinicio de página y "ambas fechas completas" viven
 * en useBookingsFilters, ya cubiertos en su propio test). Se prueba con
 * props directas, verificando únicamente el wiring de eventos.
 */
function renderFiltersBar(
  overrides: Partial<Parameters<typeof BookingsFiltersBar>[0]> = {},
) {
  const onEventNameChange = vi.fn()
  const onStatusChange = vi.fn()
  const onDateFromChange = vi.fn()
  const onDateToChange = vi.fn()
  const utils = render(
    <BookingsFiltersBar
      eventNameDraft=""
      status=""
      dateFromDraft=""
      dateToDraft=""
      onEventNameChange={onEventNameChange}
      onStatusChange={onStatusChange}
      onDateFromChange={onDateFromChange}
      onDateToChange={onDateToChange}
      {...overrides}
    />,
  )
  return { onEventNameChange, onStatusChange, onDateFromChange, onDateToChange, ...utils }
}

describe('BookingsFiltersBar', () => {
  it('debería mostrar los valores draft recibidos por props en cada campo', () => {
    // Given/When: se renderiza con valores ya poblados
    renderFiltersBar({
      eventNameDraft: 'Coldplay',
      status: 'confirmed',
      dateFromDraft: '2026-01-01',
      dateToDraft: '2026-01-31',
    })

    // Then: cada input refleja el valor recibido
    expect(screen.getByLabelText('Buscar por evento')).toHaveValue('Coldplay')
    expect(screen.getByLabelText('Filtrar por estado')).toHaveValue('confirmed')
    expect(screen.getByLabelText('Fecha desde')).toHaveValue('2026-01-01')
    expect(screen.getByLabelText('Fecha hasta')).toHaveValue('2026-01-31')
  })

  it('debería invocar onEventNameChange con el nuevo valor al escribir en el buscador de evento', () => {
    // Given: la barra de filtros renderizada
    const { onEventNameChange } = renderFiltersBar()

    // When: se escribe en el input de búsqueda por evento
    fireEvent.change(screen.getByLabelText('Buscar por evento'), {
      target: { value: 'Coldplay' },
    })

    // Then: se invoca el handler con el valor tecleado
    expect(onEventNameChange).toHaveBeenCalledWith('Coldplay')
  })

  it('debería invocar onStatusChange con el nuevo valor al elegir un status', () => {
    // Given: la barra de filtros renderizada
    const { onStatusChange } = renderFiltersBar()

    // When: se selecciona un status del dropdown
    fireEvent.change(screen.getByLabelText('Filtrar por estado'), {
      target: { value: 'pending' },
    })

    // Then: se invoca el handler con el status elegido
    expect(onStatusChange).toHaveBeenCalledWith('pending')
  })

  it('debería invocar onDateFromChange y onDateToChange al elegir cada fecha', () => {
    // Given: la barra de filtros renderizada
    const { onDateFromChange, onDateToChange } = renderFiltersBar()

    // When: se eligen ambas fechas
    fireEvent.change(screen.getByLabelText('Fecha desde'), {
      target: { value: '2026-02-01' },
    })
    fireEvent.change(screen.getByLabelText('Fecha hasta'), {
      target: { value: '2026-02-28' },
    })

    // Then: se invoca cada handler con su valor correspondiente
    expect(onDateFromChange).toHaveBeenCalledWith('2026-02-01')
    expect(onDateToChange).toHaveBeenCalledWith('2026-02-28')
  })
})
