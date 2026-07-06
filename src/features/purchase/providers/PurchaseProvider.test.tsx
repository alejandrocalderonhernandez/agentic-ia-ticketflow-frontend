import { describe, it, expect } from 'vitest'
import type { ReactNode } from 'react'
import { renderHook, act } from '@testing-library/react'
import { PurchaseProvider, usePurchase } from './PurchaseProvider'
import type { Event } from '../../../api/endpoints/eventsApi'
import type { ContactDetails } from '../../../schemas/user.schema'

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

  it('debería retornar el valor por defecto "no-op" cuando usePurchase se usa fuera de PurchaseProvider, sin lanzar error', () => {
    // Given/When: se monta el hook sin envolverlo en <PurchaseProvider>
    const { result } = renderHook(() => usePurchase())

    // Then: retorna el contexto por defecto, sin romper el árbol
    expect(result.current.selectedEvent).toBeNull()
    expect(result.current.contactDetails).toBeNull()
    expect(() => result.current.setSelectedEvent(mockEvent)).not.toThrow()
    expect(() =>
      result.current.setContactDetails(mockContactDetails),
    ).not.toThrow()
  })
})
