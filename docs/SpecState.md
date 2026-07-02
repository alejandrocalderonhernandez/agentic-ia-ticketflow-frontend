# SpecState.md — Especificación de gestión de estado (Store) de TicketFlow

> Basado en `Context.md` (PRD TicketFlow v1.0.0), secciones 6.1 (Authentication State), 6.2 (Purchase Flow State), 6.3 (Booking State Machine) y 5.5 (My Bookings — optimistic update).
> Complementa `SpecAuth.md` (flujo de login/logout) y `SpecPurchase.md` (FSM del stepper), reutilizando sus definiciones sin duplicarlas.
> Documento agnóstico de framework — aplica igual a React, Angular o Vue (sección 3.3 del PRD). Todo el código se expresa en JS plano.
>
> ⚠️ **Nota de fidelidad al contexto:** Context.md **no define una arquitectura de store** (no menciona Redux, Zustand, Pinia, NgRx, Context API ni ninguna librería/patrón específico). Los "slices" y los límites global/local descritos aquí son una **propuesta de organización** para satisfacer los comportamientos que el PRD sí exige explícitamente (secciones 6.1, 6.2, 6.3, 5.5). Se marca claramente, sección por sección, qué proviene literalmente del PRD y qué es decisión de arquitectura.

---

## 1. Principio de diseño: Separation of Concerns aplicado al estado

El estado de la aplicación se divide en función de **quién lo necesita y por cuánto tiempo**, no de qué pantalla lo dibuja primero:

| Capa | Responsabilidad única | No debe hacer |
|---|---|---|
| **Slices del store (estado global)** | Datos que sobreviven a la pantalla que los originó y/o son consultados por más de un componente no relacionado entre sí (sidebar, guards, stepper completo, tabla de bookings) | No debe contener estado efímero de un solo control de UI |
| **Estado local (por componente/feature)** | Datos que solo importan mientras un control específico está montado (foco de un input, apertura de un modal, hover de un popover) | No debe filtrarse a otras pantallas ni sobrevivir a un desmontaje |
| **FSM por slice** | Reglas de transición válidas de cada dominio (auth, purchase, bookings) | No conoce cómo se persiste el dato ni cómo se pinta |
| **Revalidation** | Mantener consistencia entre el store y el backend tras una mutación | No decide reglas de negocio, solo dispara refetch/ajuste post-mutación |

---

## 2. Límites entre estado global y estado local

### 2.1 Estado global (vive en el store, fuera del ciclo de vida de un componente)

| Dato | Slice | Por qué es global | Fuente en Context.md |
|---|---|---|---|
| Token de sesión | `authSlice` | Lo necesitan: interceptor de request, route guard, sidebar, cualquier pantalla protegida | 7.1, 9, 5.3 |
| Perfil del usuario (`GET /users/me`) | `authSlice` | Se muestra en sidebar y pre-rellena Step 2 del stepper — dos consumidores no relacionados | 5.3, 5.4 Step 2 |
| Paso actual del stepper + selección acumulada (evento, detalles, asiento, pago) | `purchaseSlice` | Debe sobrevivir la navegación entre los 5 pasos (componentes distintos) | 6.2, 5.4 |
| Lista de bookings + filtros + paginación | `bookingsSlice` | Los filtros se serializan en la URL ("la URL es la fuente de verdad", PRD 5.5) y la tabla los consume junto con la paginación | 5.5 |
| Caché en memoria de eventos (`GET /events`) | `purchaseSlice` (o módulo adyacente) | Reutilizado entre Step 1 y "Buy another" — ya documentado como propuesta en `SpecPurchase.md` sección 4 | ⚠️ Propuesta (no en PRD) |

### 2.2 Estado local (vive y muere con el componente)

| Dato | Por qué es local |
|---|---|
| Texto en progreso de un `<input>` antes de submit (ej. mientras el usuario escribe el email en Login) | Solo le importa al formulario de Login mientras está montado; una vez enviado, pasa a `authSlice` como resultado, no como borrador |
| Toggle mostrar/ocultar password (PRD 5.2) | Puramente visual, un solo componente |
| Apertura/cierre del modal de confirmación de cancelación (PRD 5.5: *"confirmation modal"*) | Solo la fila de la tabla que lo abrió lo necesita |
| Contenido del popover de asiento (hover/click) | Efímero, descartable al mover el mouse — no aporta valor fuera del mapa de asientos (ver `SpecSeatMap.md`) |
| Spinner de botón de pago mientras se espera `POST /payment/process` | Es una bandera de UI de un único botón, no un dato de negocio reutilizable |

### 2.3 Regla general (Separation of Concerns)
> Si el dato debe sobrevivir a un cambio de ruta/paso o lo consume más de un componente sin relación jerárquica directa → **global (slice)**.
> Si el dato desaparece sin pérdida de información relevante al desmontar el componente → **local**.

Esta regla es una convención de arquitectura, no un requisito literal de Context.md — se propone porque el PRD sí exige comportamientos que dependen de esta persistencia (ej. datos del stepper sobreviviendo a la navegación 1↔2↔3↔4, PRD 6.2).

---

## 3. Slices del store

### 3.1 `authSlice`

```js
// store/authSlice.js
const initialState = {
  status: 'unauthenticated', // 'unauthenticated' | 'authenticated'
  token: null,                // espejo de tokenStorage — ver SpecAuth.md
  user: null,                 // { name, email, ... } desde GET /users/me
};
```

- **Responsabilidad:** reflejar el estado de sesión y los datos de perfil.
- **No** implementa la persistencia en `localStorage` directamente — delega a `tokenStorage` (definido en `SpecAuth.md`, sección 3), evitando duplicar esa responsabilidad (Separation of Concerns).
- **Consumidores documentados en el PRD:** sidebar (5.3), route guard (5.3), Step 2 del stepper (5.4).

### 3.2 `purchaseSlice`

```js
// store/purchaseSlice.js
const initialState = {
  step: 'step-1',              // FSM — ver SpecPurchase.md sección 1
  selectedEventId: null,       // Step 1
  details: null,               // Step 2 — { firstName, lastName, email, phone }
  selectedSeatId: null,        // Step 3
  payment: null,               // Step 4 — método + estado de intento
  idempotencyKey: null,        // ver SpecPurchase.md sección 5
  lastBooking: null,           // resultado de POST /bookings, consumido en Step 5
};
```

- **Responsabilidad:** todo el estado que debe sobrevivir la navegación entre los 5 pasos del stepper.
- La FSM de transición entre pasos **no vive en este slice** — vive en `purchaseFsm` (`SpecPurchase.md`, sección 1.3), que es un módulo puro sin estado. El slice solo almacena el resultado (`step`) de aplicar esa FSM.
- **Se resetea completo** al ejecutar `BUY_ANOTHER` (`step-5 → step-1`), incluida la Idempotency Key (`SpecPurchase.md`, sección 5.2).

### 3.3 `bookingsSlice`

```js
// store/bookingsSlice.js
const initialState = {
  items: [],                   // resultado de GET /bookings
  filters: {
    eventName: '',
    status: null,               // 'confirmed' | 'pending' | 'cancelled'
    dateFrom: null,
    dateTo: null,
  },
  pagination: { page: 1, limit: 10 }, // default limit: 10 — PRD 5.5
  loading: false,
};
```

- **Responsabilidad:** la lista de reservas del usuario, sus filtros y su paginación.
- **Regla literal del PRD (5.5):** *"Filters are serialized as URL query params — the URL is the source of truth."* Esto implica que `bookingsSlice.filters` y `bookingsSlice.pagination` deben derivarse de la URL, no al revés — el slice es una **proyección** del estado de la URL, no la fuente primaria.

```js
// store/bookingsSlice.js (derivación desde la URL)
export function deriveFiltersFromUrl(searchParams) {
  return {
    eventName: searchParams.get('eventName') ?? '',
    status: searchParams.get('status'),
    dateFrom: searchParams.get('dateFrom'),
    dateTo: searchParams.get('dateTo'),
  };
}
```

### 3.4 Independencia entre slices
Los tres slices **no se leen entre sí directamente**. Por ejemplo, cuando el stepper completa una compra (`purchaseSlice.lastBooking`), no empuja el nuevo booking dentro de `bookingsSlice.items` — la tabla de bookings vuelve a pedir `GET /bookings` cuando se visita `/bookings` (PRD 5.5 no describe una sincronización directa entre el resultado de compra y la tabla; solo indica que Step 5 tiene un botón "View my tickets" que **navega** a `/bookings`, PRD 5.4 Step 5). Esto evita acoplar un slice a la forma interna de otro.

---

## 4. FSM por slice

### 4.1 `authSlice` — FSM (PRD 6.1, literal — ya definida en `SpecAuth.md` sección 7)

```
[unauthenticated]
      ↓ POST /auth/login (success)
[authenticated]
      ↓ POST /auth/logout | 401 global (SpecAuth.md sección 6)
[unauthenticated]
```

```js
export const authFsm = {
  initial: 'unauthenticated',
  states: {
    unauthenticated: { on: { LOGIN_SUCCESS: 'authenticated' } },
    authenticated: { on: { LOGOUT: 'unauthenticated', SESSION_EXPIRED_401: 'unauthenticated' } },
  },
};
```

### 4.2 `purchaseSlice` — FSM (PRD 6.2, literal — ya definida en `SpecPurchase.md` sección 1)

Se reutiliza tal cual `purchaseFsm` de `SpecPurchase.md` — no se redefine aquí para evitar dos fuentes de verdad sobre las mismas transiciones. `purchaseSlice.step` es simplemente el estado actual de esa FSM.

### 4.3 `bookingsSlice` — FSM por booking individual (PRD 6.3, literal)

```
[confirmed] ──→ [cancelled]  (terminal — no reversible)
[pending]   ──→ [cancelled]  (terminal — no reversible)
[cancelled] ──→ ✗ (no puede transicionar — devuelve 409)
```

```js
// store/bookingFsm.js
export function bookingTransition(currentStatus, event) {
  if (currentStatus === 'cancelled') {
    return currentStatus; // terminal — cualquier intento debe fallar con 409 (PRD 6.3)
  }
  if ((currentStatus === 'confirmed' || currentStatus === 'pending') && event === 'CANCEL') {
    return 'cancelled';
  }
  return currentStatus;
}
```

> Nota: esta FSM aplica a **un booking individual dentro de `bookingsSlice.items`**, no al slice completo — el slice como contenedor no tiene estados propios más allá de `loading`/`idle`, que es una bandera de carga, no una FSM de negocio.

---

## 5. Revalidation tras cancelación

**Regla literal del PRD (5.5, Cancel behavior):**
> "On success → update row status in table (optimistic update)."

> ⚠️ **Nota de fidelidad al contexto:** el PRD documenta explícitamente un **optimistic update** (actualizar la fila localmente sin esperar confirmación adicional), **no** una estrategia de revalidación/refetch en background. Lo que sigue en esta sección combina lo que el PRD sí pide (optimistic update) con una **propuesta de revalidación complementaria**, solicitada en este encargo, para cubrir un caso que el optimistic update por sí solo no resuelve: paginación y conteos totales pueden quedar desincronizados si, por ejemplo, un filtro de `status=confirmed` deja de incluir la fila recién cancelada.

### 5.1 Paso 1 — Optimistic update (literal del PRD)
```js
// store/bookingsSlice.js
export function applyOptimisticCancel(state, bookingId) {
  return {
    ...state,
    items: state.items.map((booking) =>
      booking.id === bookingId
        ? { ...booking, status: bookingTransition(booking.status, 'CANCEL') }
        : booking
    ),
  };
}
```
- Ocurre **inmediatamente** tras la confirmación del modal (PRD 5.5), antes de esperar cualquier respuesta adicional del servidor más allá de `PATCH /bookings/:id/cancel`.

### 5.2 Paso 2 — Revalidación propuesta (no literal del PRD)
- **Disparador:** éxito de `PATCH /bookings/:id/cancel`.
- **Acción:** si el filtro activo (`bookingsSlice.filters.status`) es distinto de `null`/`'todos'` y **excluye** `'cancelled'`, revalidar la página actual con `GET /bookings?...` para que la fila desaparezca de la vista filtrada de forma consistente con lo que el backend reportaría, en lugar de dejarla visible con status `cancelled` dentro de un filtro que la excluye.
- **Si el filtro es `null` o incluye `'cancelled'`:** no se requiere revalidación — el optimistic update ya es suficiente y evita una llamada de red innecesaria.

```js
// store/bookingsRevalidation.js
export async function revalidateAfterCancel(httpClient, state) {
  const filterExcludesCancelled =
    state.filters.status && state.filters.status !== 'cancelled';

  if (!filterExcludesCancelled) {
    return null; // el optimistic update ya es suficiente
  }

  const response = await httpClient.get('/bookings', {
    params: { ...state.filters, ...state.pagination },
  });

  return response.data; // reemplaza items + metadatos de paginación
}
```

### 5.3 Manejo del caso `409` (booking ya cancelado)
Según la FSM de la sección 4.3, si el usuario intenta cancelar un booking que el backend ya considera `cancelled` (ej. doble clic, pestaña duplicada), la API devuelve `409` (PRD 6.3). En ese caso:
- **No** se aplica el optimistic update (evitar mostrar un estado que el backend rechazó).
- Se revierte cualquier cambio optimista ya aplicado y se fuerza una revalidación completa de la fila afectada, para reflejar el estado real del backend.

```js
export function handleCancelConflict(state, bookingId) {
  // Revertir optimistic update si se había aplicado antes de recibir el 409
  return revalidateSingleBooking(state, bookingId);
}
```

---

## 6. Diagrama Mermaid — Slices del store

```mermaid
graph TD
    subgraph Global["Estado global (store)"]
        AuthSlice["authSlice<br/>status, token, user"]
        PurchaseSlice["purchaseSlice<br/>step, selectedEventId, details,<br/>selectedSeatId, payment, idempotencyKey"]
        BookingsSlice["bookingsSlice<br/>items, filters, pagination"]
    end

    subgraph Modules["Módulos de dominio (sin estado propio)"]
        AuthFsm["authFsm"]
        PurchaseFsm["purchaseFsm (SpecPurchase.md)"]
        BookingFsm["bookingFsm (por item)"]
        TokenStorage["tokenStorage (localStorage — SpecAuth.md)"]
        Revalidation["bookingsRevalidation"]
    end

    subgraph Consumers["Consumidores (PRD)"]
        Sidebar["Sidebar (/home)<br/>PRD 5.3"]
        RouteGuard["routeGuard<br/>SpecLayout.md"]
        Step1["Step 1 - Select Event"]
        Step2["Step 2 - Your Details"]
        Step3["Step 3 - Select Seat"]
        Step4["Step 4 - Payment"]
        Step5["Step 5 - Confirmation"]
        BookingsTable["Tabla de Bookings<br/>PRD 5.5"]
    end

    AuthSlice --> AuthFsm
    AuthSlice --> TokenStorage
    PurchaseSlice --> PurchaseFsm
    BookingsSlice --> BookingFsm
    BookingsSlice --> Revalidation

    AuthSlice --> Sidebar
    AuthSlice --> RouteGuard
    AuthSlice --> Step2

    PurchaseSlice --> Step1
    PurchaseSlice --> Step2
    PurchaseSlice --> Step3
    PurchaseSlice --> Step4
    PurchaseSlice --> Step5

    BookingsSlice --> BookingsTable

    RouteGuard -.->|"protege"| Step1
    RouteGuard -.->|"protege"| BookingsTable
```

---

## 7. Resumen de trazabilidad con Context.md

| Sección de este documento | Fuente en Context.md |
|---|---|
| FSM de `authSlice` | 6.1 (literal) |
| FSM de `purchaseSlice` | 6.2 (literal, reutilizada de `SpecPurchase.md`) |
| FSM de `bookingsSlice` (por item) | 6.3 (literal) |
| Filtros de bookings derivados de la URL | 5.5 ("the URL is the source of truth") |
| Optimistic update tras cancelación | 5.5 (literal) |
| Revalidación tras cancelación (más allá del optimistic update) | ⚠️ Propuesta — solicitada en este encargo, no descrita como tal en el PRD |
| División global/local del estado | ⚠️ Propuesta de arquitectura — el PRD no define una capa de store; se infiere de qué datos deben sobrevivir a qué navegaciones (6.2, 5.3, 5.5) |
| Independencia entre slices | ⚠️ Propuesta de arquitectura (Separation of Concerns), no descrita en el PRD |

> ⚠️ **Aclaración general de fidelidad:** a diferencia de `SpecAuth.md`, `SpecHttp.md`, `SpecLayout.md` y `SpecPurchase.md` — donde la mayoría del contenido es trazable línea a línea al PRD — este documento describe una **arquitectura de estado que Context.md no define explícitamente**. Las FSMs de auth, purchase y bookings sí son literales del PRD; la organización en "slices", los límites global/local y la estrategia de revalidación son decisiones de diseño razonables para cumplir esos comportamientos, no requisitos documentados. Se recomienda validar esta propuesta con el equipo antes de fijarla como arquitectura definitiva.
