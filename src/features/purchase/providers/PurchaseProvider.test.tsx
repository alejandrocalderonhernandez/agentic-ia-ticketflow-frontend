import { describe, it, expect } from 'vitest'
import type { ReactNode } from 'react'
import { renderHook, act } from '@testing-library/react'
import { PurchaseProvider, usePurchase } from './PurchaseProvider'
import type { Event } from '../../../api/endpoints/eventsApi'
import type { ContactDetails } from '../../../schemas/user.schema'
import type { SelectedSeat } from './PurchaseProvider'

const mockEvent: Event = {
  id: 'evt-001',
  venueId: 'ven-001',
  name: 'Bad Liebre',
  date: '2025-02-15',
  time: '21:00',
  location: 'Ciudad de México, México',
  imageUrl: 'https://example.com/bad-liebre.png',
  basePrice: 150,
  currency: 'USD',
}

const mockContactDetails: ContactDetails = {
  name: 'Sofía',
  lastname: 'Hernández',
  email: 'sofia.hernandez@ticketflow.com',
  phone: '+525511223344',
}

const mockSelectedSeat: SelectedSeat = {
  seatId: 'sea-001',
  row: 1,
  col: 1,
  zoneId: 'zon-001',
  zoneName: 'VIP',
  price: 150,
}

function wrapper({ children }: { children: ReactNode }) {
  return <PurchaseProvider>{children}</PurchaseProvider>
}

describe('PurchaseProvider / usePurchase', () => {
  it('debería exponer selectedEvent null y contactDetails null como estado inicial (SpecPurchase.md §1)', () => {
    // Given/When: se monta el hook envuelto en PurchaseProvider sin ninguna acción previa
    const { result } = renderHook(() => usePurchase(), { wrapper })

    // Then: el estado inicial refleja que aún no hay evento ni datos de contacto
    expect(result.current.selectedEvent).toBeNull()
    expect(result.current.contactDetails).toBeNull()
  })

  it('debería exponer selectedSeat null como estado inicial (SpecSeatMap.md §4, mutación de salida del Paso 3)', () => {
    // Given/When: se monta el hook envuelto en PurchaseProvider sin ninguna acción previa
    const { result } = renderHook(() => usePurchase(), { wrapper })

    // Then: el estado inicial refleja que aún no hay asiento seleccionado
    expect(result.current.selectedSeat).toBeNull()
  })

  it('debería poblar selectedEvent al invocar setSelectedEvent con un evento (mutación de salida del Paso 1)', () => {
    // Given: el hook montado con su estado inicial
    const { result } = renderHook(() => usePurchase(), { wrapper })

    // When: se invoca setSelectedEvent con un evento válido
    act(() => {
      result.current.setSelectedEvent(mockEvent)
    })

    // Then: el slice purchase queda poblado con el evento seleccionado
    expect(result.current.selectedEvent).toEqual(mockEvent)
  })

  it('debería volver a selectedEvent null al invocar setSelectedEvent con null', () => {
    // Given: un evento ya seleccionado en el contexto
    const { result } = renderHook(() => usePurchase(), { wrapper })
    act(() => {
      result.current.setSelectedEvent(mockEvent)
    })
    expect(result.current.selectedEvent).toEqual(mockEvent)

    // When: se invoca setSelectedEvent(null)
    act(() => {
      result.current.setSelectedEvent(null)
    })

    // Then: selectedEvent vuelve a su estado inicial
    expect(result.current.selectedEvent).toBeNull()
  })

  it('debería poblar contactDetails al invocar setContactDetails con datos válidos (mutación de salida del Paso 2)', () => {
    // Given: el hook montado con su estado inicial
    const { result } = renderHook(() => usePurchase(), { wrapper })

    // When: se invoca setContactDetails con los datos de contacto
    act(() => {
      result.current.setContactDetails(mockContactDetails)
    })

    // Then: el slice purchase queda poblado con los datos de contacto
    expect(result.current.contactDetails).toEqual(mockContactDetails)
  })

  it('debería volver a contactDetails null al invocar setContactDetails con null', () => {
    // Given: datos de contacto ya guardados en el contexto
    const { result } = renderHook(() => usePurchase(), { wrapper })
    act(() => {
      result.current.setContactDetails(mockContactDetails)
    })
    expect(result.current.contactDetails).toEqual(mockContactDetails)

    // When: se invoca setContactDetails(null)
    act(() => {
      result.current.setContactDetails(null)
    })

    // Then: contactDetails vuelve a su estado inicial
    expect(result.current.contactDetails).toBeNull()
  })

  it('debería mantener selectedEvent y contactDetails de forma independiente entre sí', () => {
    // Given: el hook montado con su estado inicial
    const { result } = renderHook(() => usePurchase(), { wrapper })

    // When: se setea únicamente el evento
    act(() => {
      result.current.setSelectedEvent(mockEvent)
    })

    // Then: contactDetails permanece sin tocar
    expect(result.current.selectedEvent).toEqual(mockEvent)
    expect(result.current.contactDetails).toBeNull()
  })

  it('debería poblar selectedSeat al invocar setSelectedSeat con un asiento (mutación de salida del Paso 3)', () => {
    // Given: el hook montado con su estado inicial
    const { result } = renderHook(() => usePurchase(), { wrapper })

    // When: se invoca setSelectedSeat con un asiento válido
    act(() => {
      result.current.setSelectedSeat(mockSelectedSeat)
    })

    // Then: el slice purchase queda poblado con el asiento seleccionado
    expect(result.current.selectedSeat).toEqual(mockSelectedSeat)
  })

  it('debería volver a selectedSeat null al invocar setSelectedSeat con null (deselección)', () => {
    // Given: un asiento ya seleccionado en el contexto
    const { result } = renderHook(() => usePurchase(), { wrapper })
    act(() => {
      result.current.setSelectedSeat(mockSelectedSeat)
    })
    expect(result.current.selectedSeat).toEqual(mockSelectedSeat)

    // When: se invoca setSelectedSeat(null)
    act(() => {
      result.current.setSelectedSeat(null)
    })

    // Then: selectedSeat vuelve a su estado inicial
    expect(result.current.selectedSeat).toBeNull()
  })

  it('debería reemplazar selectedSeat al invocar setSelectedSeat con un asiento distinto (cambio de selección)', () => {
    // Given: un asiento ya seleccionado en el contexto
    const { result } = renderHook(() => usePurchase(), { wrapper })
    act(() => {
      result.current.setSelectedSeat(mockSelectedSeat)
    })

    // When: se invoca setSelectedSeat con un asiento distinto
    const anotherSeat: SelectedSeat = {
      seatId: 'sea-003',
      row: 2,
      col: 1,
      zoneId: 'zon-002',
      zoneName: 'General',
      price: 80,
    }
    act(() => {
      result.current.setSelectedSeat(anotherSeat)
    })

    // Then: selectedSeat refleja únicamente la nueva selección (un único valor)
    expect(result.current.selectedSeat).toEqual(anotherSeat)
  })

  it('debería mantener selectedSeat independiente de selectedEvent y contactDetails', () => {
    // Given: el hook montado con su estado inicial
    const { result } = renderHook(() => usePurchase(), { wrapper })

    // When: se setea únicamente el asiento
    act(() => {
      result.current.setSelectedSeat(mockSelectedSeat)
    })

    // Then: selectedEvent y contactDetails permanecen sin tocar
    expect(result.current.selectedSeat).toEqual(mockSelectedSeat)
    expect(result.current.selectedEvent).toBeNull()
    expect(result.current.contactDetails).toBeNull()
  })

  it('debería retornar el valor por defecto "no-op" cuando usePurchase se usa fuera de PurchaseProvider, sin lanzar error', () => {
    // Given/When: se monta el hook sin envolverlo en <PurchaseProvider>
    const { result } = renderHook(() => usePurchase())

    // Then: retorna el contexto por defecto, sin romper el árbol
    expect(result.current.selectedEvent).toBeNull()
    expect(result.current.contactDetails).toBeNull()
    expect(result.current.selectedSeat).toBeNull()
    expect(() => result.current.setSelectedEvent(mockEvent)).not.toThrow()
    expect(() =>
      result.current.setContactDetails(mockContactDetails),
    ).not.toThrow()
    expect(() =>
      result.current.setSelectedSeat(mockSelectedSeat),
    ).not.toThrow()
  })
})
