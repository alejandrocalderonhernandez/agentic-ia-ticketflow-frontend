# SpecState — Gestión de Estado de TicketFlow

> **Fuente única de los slices:** Context.md 8.4. Esta sección es, según Context.md 8, "el plano final, no un punto de partida" — este documento traduce esos cuatro slices, con estos nombres y estos campos, a un modelo de gestión de estado. No se inventa una estructura propia ni se le cambia el nombre a ningún slice ni campo.
>
> **Fuente del contrato de datos:** todo código de error y payload citado aquí proviene literalmente de `ticketflow-api.postman_collection.json` (ver Context.md 3.2.1).
>
> Este documento es agnóstico de framework y de librería de gestión de estado — no asume Redux, NgRx, Pinia, Zustand ni ningún otro paquete concreto. Se usa vocabulario genérico ya presente en Context.md: **slice**, **acción**, **estado**, **transición**.

---

## 1. Los cuatro slices — referencia (Context.md 8.4)

| Slice | Campos principales | Lo consume |
|---|---|---|
| `auth` | `user`, `isAuthenticated` | Home (sidebar), Route Guards |
| `purchase` | `selectedEvent`, `contactDetails`, `selectedSeat`, `paymentResult` | Purchase Flow — los 5 pasos |
| `seatMap` | `zones`, `seats`, `selectedSeatId` | Paso 3 — selección de asiento |
| `bookings` | `filters`, `page`, `limit`, `items` | My Bookings |

---

## 2. Slice `auth`

**Campos:** `user`, `isAuthenticated`.

**Lo consume:** el sidebar de Home (Context.md 5.3) y los Route Guards (Context.md 8.5).

### 2.1 FSM

Basada en la state machine de autenticación (Context.md 6.1). A nivel de slice, se expresa como el campo booleano `isAuthenticated`:

```mermaid
stateDiagram-v2
    [*] --> no_autenticado
    no_autenticado --> autenticado: POST /auth/login (200)\nmutación: user + isAuthenticated=true
    autenticado --> no_autenticado: POST /auth/logout (200)\nmutación: user=null + isAuthenticated=false
    autenticado --> no_autenticado: 401 en cualquier otro endpoint\n(vía response interceptor, 8.3)\nmutación: user=null + isAuthenticated=false
```

### 2.2 Notas

- El error `INVALID_CREDENTIALS` (401 de `POST /auth/login`) **no muta este slice**: la autenticación nunca llegó a completarse, por lo que `auth` permanece en `no_autenticado`. Ese error se maneja localmente en el componente de login (ver `SpecAuth.md`), no en este slice.
- La transición `autenticado → no_autenticado` disparada por un `401` global es un efecto del response interceptor (Context.md 8.3), no una acción propia de este slice — el slice solo recibe la mutación resultante.

---

## 3. Slice `purchase`

**Campos:** `selectedEvent`, `contactDetails`, `selectedSeat`, `paymentResult`.

**Lo consume:** los 5 pasos del Purchase Flow (Context.md 5.4).

### 3.1 FSM

Basada en la state machine del Purchase Flow (Context.md 6.2): los pasos pueden navegarse hacia atrás (1→2→3→4), pero no desde el paso 5.

```mermaid
stateDiagram-v2
    [*] --> paso1_seleccionar_evento
    paso1_seleccionar_evento --> paso2_tus_datos: evento seleccionado\nmutación: selectedEvent
    paso2_tus_datos --> paso1_seleccionar_evento: volver
    paso2_tus_datos --> paso3_seleccionar_asiento: datos confirmados\nmutación: contactDetails
    paso3_seleccionar_asiento --> paso2_tus_datos: volver
    paso3_seleccionar_asiento --> paso4_payment: asiento seleccionado\nmutación: selectedSeat
    paso4_payment --> paso3_seleccionar_asiento: volver
    paso4_payment --> paso5_confirmation: pago aprobado (90%)\nmutación: paymentResult
    paso4_payment --> paso4_payment: pago rechazado (10%, PAYMENT_DECLINED)\nestado de error, sin mutación de avance
    paso5_confirmation --> paso1_seleccionar_evento: "Buy another"\nreinicio del slice completo
    paso5_confirmation --> [*]: "View my tickets" (sale del stepper)
```

### 3.2 Manejo de errores dentro del slice

| Código | Status | Endpoint | Efecto en el slice |
|---|---|---|---|
| `PAYMENT_DECLINED` | 402 | `POST /payment/process` | Permanece en Paso 4, estado de error; `paymentResult` no se muta hasta un pago aprobado (Context.md 5.4 Paso 4) |
| `SEAT_UNAVAILABLE` | 409 | `POST /bookings` | Ocurre si el asiento fue tomado entre la selección y la creación del booking |

> **Sobre `SEAT_UNAVAILABLE`:** Context.md 11 excluye explícitamente de alcance el "Bloqueo de asientos en tiempo real (race conditions)". El código de error existe en el contrato del backend, pero Context.md no documenta qué debe mostrar la UI del Paso 4 en este caso específico (¿volver al Paso 3? ¿mostrar un mensaje y permitir reintentar?). Se señala como **pendiente de confirmar** — no se inventa un comportamiento.

### 3.3 Reinicio del slice

Context.md 5.4 Paso 5 especifica: **"Buy another → reiniciar stepper al Paso 1"**. Esto implica reiniciar los cuatro campos del slice `purchase` a su estado inicial. Context.md no detalla explícitamente si este reinicio también limpia el slice `seatMap` (sección 4) — dado que `seatMap` depende del evento seleccionado, es razonable esperar que se vuelva a poblar al llegar de nuevo al Paso 3, pero el mecanismo exacto (limpiar de inmediato vs. sobrescribir en el siguiente `GET /events/:id/seats`) **no está documentado** y se señala como pendiente.

---

## 4. Slice `seatMap`

**Campos:** `zones`, `seats`, `selectedSeatId`.

**Lo consume:** Paso 3 del Purchase Flow (Context.md 5.4).

### 4.1 Naturaleza del estado

A diferencia de `auth`, `purchase` y `bookings`, Context.md **no define una state machine formal** para este slice. Lo que sí está documentado son dos tipos de estado distintos que conviven en él:

1. **Estado de servidor (`zones`, `seats`):** viene tal cual de `GET /events/:id/seats` y no se muta localmente. Cada asiento trae su propio `status`: `available | occupied` (Context.md 5.4 Paso 3, confirmado en el Postman collection).
2. **Estado de selección local (`selectedSeatId`):** puramente del cliente, no se sincroniza con el servidor hasta que se crea el booking.

```mermaid
stateDiagram-v2
    state "seats[] (servidor)" as servidor {
        available --> occupied: solo vía POST /bookings\nde otro usuario o de este mismo\n(no hay mutación local)
    }
    state "selectedSeatId (cliente)" as cliente {
        [*] --> ninguno
        ninguno --> asiento_X: click en asiento available\nmutación: selectedSeatId = seatId
        asiento_X --> ninguno: click de nuevo sobre el mismo asiento\n(deselección)\nmutación: selectedSeatId = null
        asiento_X --> asiento_Y: click en otro asiento available\nmutación: selectedSeatId = seatId
    }
```

### 4.2 Notas

- Un asiento con `status: occupied` no es clickable (Context.md 5.4, tabla de estados del asiento) — no puede convertirse en `selectedSeatId`.
- El botón **Next** del Paso 3 permanece deshabilitado mientras `selectedSeatId` sea nulo (Context.md 5.4).
- No existe en Context.md ninguna lógica de revalidación o bloqueo en tiempo real para este slice — está explícitamente fuera de alcance (Context.md 11). Si el asiento seleccionado localmente pasa a `occupied` en el servidor por otro usuario, el único punto donde eso se manifiesta es el `409 SEAT_UNAVAILABLE` al intentar `POST /bookings` (sección 3.2) — no hay una sincronización proactiva del `seatMap` mientras el usuario navega el Paso 3.

---

## 5. Slice `bookings`

**Campos:** `filters`, `page`, `limit`, `items`.

**Lo consume:** My Bookings (Context.md 5.5).

### 5.1 FSM — estado de cada booking

Basada en la Booking State Machine (Context.md 6.3), aplicada a cada elemento de `items`:

```mermaid
stateDiagram-v2
    [*] --> confirmed
    [*] --> pending
    confirmed --> cancelled: PATCH /bookings/:id/cancel (200)\nterminal, no reversible
    pending --> cancelled: PATCH /bookings/:id/cancel (200)\nterminal, no reversible
    cancelled --> cancelled: PATCH /bookings/:id/cancel de nuevo\n409 INVALID_TRANSITION\n(no hay transición real)
```

El botón de cancelar solo es visible/habilitado si el `status` es `confirmed` o `pending` (Context.md 5.5) — es decir, la UI ya previene la mayoría de los intentos de transición inválida, pero el backend es la fuente de verdad final (ver sección 5.3).

### 5.2 Filtros como query params — la URL es la fuente de verdad

Context.md 5.5 es explícito: **"Los filtros se serializan como URL query params — la URL es la source of truth"**. Esto significa que los campos `filters`, `page` y `limit` del slice deben mantenerse sincronizados con los query params de la URL (`eventName`, `status`, `dateFrom`, `dateTo`, `page`, `limit` — nombres confirmados en el Postman collection). Cualquier cambio en la URL debe reflejarse en el slice, y viceversa. El mecanismo concreto de esa sincronización (listener de ruta, efecto reactivo, etc.) depende del framework y no se define en este documento agnóstico.

Al cambiar cualquier filtro → se dispara `GET /bookings?status=x&eventName=y&page=1&limit=10` y `items` se reemplaza con `response.data.data`.

### 5.3 Revalidación tras `INVALID_TRANSITION`

Este es el caso central de manejo de errores del slice `bookings`, y el motivo por el que **no basta con una actualización optimista simple**.

**Contexto del problema:**
- Context.md 5.5 documenta la cancelación como: *"En éxito → actualizar el status de la fila en la tabla (optimistic update)"*.
- El Postman collection confirma que la cancelación **no es idempotente**: cancelar dos veces el mismo booking devuelve `409 INVALID_TRANSITION`, no `200`.
- Esto significa que si el estado local de `items` está desactualizado respecto al backend (por ejemplo, el booking ya fue cancelado en otra pestaña, o el usuario alcanzó a hacer doble click antes de que el botón se deshabilitara), el intento de cancelación fallará con `409` aunque la UI mostrara el botón como disponible.

**Estrategia de revalidación:**

1. El usuario confirma la cancelación en el modal (Context.md 5.5) → se llama a `PATCH /bookings/:id/cancel`.
2. **En éxito (`200`):**
   ```json
   { "id": "TF-001", "status": "cancelled", "cancelledAt": "2026-07-04T16:00:00.000Z" }
   ```
   Se actualiza únicamente el ítem correspondiente dentro de `items` con el nuevo `status` y `cancelledAt` — sin necesidad de re-fetch completo (esta es la "optimistic update" que documenta Context.md 5.5, aplicada tras la confirmación del servidor, no antes).
3. **En error `409 INVALID_TRANSITION`:**
   ```json
   { "error": "INVALID_TRANSITION", "message": "This booking cannot be cancelled in its current state" }
   ```
   Esto indica que el estado local de ese ítem en `items` estaba desincronizado del backend. La acción correcta es **revalidar**, no reintentar la misma mutación:
   - Se descarta cualquier actualización local que se hubiera aplicado de forma anticipada sobre ese ítem.
   - Se vuelve a ejecutar `GET /bookings` con los `filters`, `page` y `limit` **actuales** del slice (los mismos ya sincronizados con la URL, sección 5.2), para traer el estado real y autoritativo de la página visible.
   - `items` se reemplaza por completo con la respuesta revalidada — no se intenta "adivinar" el nuevo estado del booking en cuestión.
4. **En error `404 BOOKING_NOT_FOUND`:** mismo principio de revalidación que en el punto 3 — el booking referenciado ya no existe o no pertenece al usuario, así que la única fuente confiable es un nuevo `GET /bookings`.

> Context.md no especifica el texto exacto del mensaje de error que debe mostrarse al usuario ante un `409 INVALID_TRANSITION` o un `404 BOOKING_NOT_FOUND` al cancelar (a diferencia del mensaje de login, que sí está documentado literalmente). Se señala como **pendiente de confirmar**.

### 5.4 Paginación — campo no cubierto por el slice fijado en 8.4

El Postman collection confirma que `GET /bookings` devuelve, además de `data`, un objeto `pagination: { page, limit, total, totalPages }`. La barra de paginación de My Bookings (Context.md 5.5) necesita `total` y/o `totalPages` para renderizar los números de página. Sin embargo, el slice `bookings` fijado en Context.md 8.4 solo declara `filters`, `page`, `limit`, `items` — **no incluye `total` ni `totalPages`**.

Esto es una omisión real entre el contrato de datos y el plano de estado, no una ambigüedad de interpretación. Se señala como **pendiente de confirmar** en lugar de añadir campos no autorizados al slice: quien implemente este Spec debe decidir (o consultar) dónde vive ese dato — no es responsabilidad de este documento inventarlo.

---

## 6. Diagrama Mermaid — Relación entre slices y consumidores

```mermaid
flowchart LR
    subgraph Slices de Estado
        AUTH["auth
        user, isAuthenticated"]
        PURCHASE["purchase
        selectedEvent, contactDetails,
        selectedSeat, paymentResult"]
        SEATMAP["seatMap
        zones, seats, selectedSeatId"]
        BOOKINGS["bookings
        filters, page, limit, items"]
    end

    subgraph Pantallas / Consumidores
        HOME["Home — sidebar (5.3)"]
        GUARDS["Route Guards (8.5)"]
        P1["Purchase Paso 1
        Seleccionar Evento"]
        P2["Purchase Paso 2
        Tus Datos"]
        P3["Purchase Paso 3
        Seleccionar Asiento"]
        P4["Purchase Paso 4
        Payment"]
        P5["Purchase Paso 5
        Confirmation"]
        MYBOOKINGS["My Bookings (5.5)"]
    end

    AUTH --> HOME
    AUTH --> GUARDS

    PURCHASE --> P1
    PURCHASE --> P2
    PURCHASE --> P3
    PURCHASE --> P4
    PURCHASE --> P5

    SEATMAP --> P3

    BOOKINGS --> MYBOOKINGS

    P3 -.selectedSeat.-> PURCHASE
    P4 -.paymentResult.-> PURCHASE
```

---

## 7. Resumen de FSMs por slice

| Slice | ¿Tiene FSM formal en Context.md? | Fuente |
|---|---|---|
| `auth` | Sí — 2 estados (`no_autenticado` / `autenticado`) | Context.md 6.1 |
| `purchase` | Sí — 5 pasos con retroceso permitido (1↔4), sin retroceso desde el paso 5 | Context.md 6.2 |
| `seatMap` | No — solo estado de servidor por asiento (`available`/`occupied`) + selección local, sin transición definida a nivel de slice | Context.md 5.4 (tabla de estados del asiento) |
| `bookings` | Sí — por ítem (`confirmed`/`pending` → `cancelled`, terminal) | Context.md 6.3 |

---

## 8. Pendientes de confirmar

- **`SEAT_UNAVAILABLE` en el Paso 4:** no está documentado el comportamiento de UI cuando `POST /bookings` devuelve `409` tras un pago ya aprobado (sección 3.2).
- **Reinicio de `seatMap` al reiniciar el stepper ("Buy another"):** no está documentado si se limpia de inmediato o se sobrescribe en el siguiente fetch (sección 3.3).
- **Mensajes de error de cancelación:** no está documentado el texto exacto para `409 INVALID_TRANSITION` ni `404 BOOKING_NOT_FOUND` en My Bookings (sección 5.3).
- **Ubicación de `total`/`totalPages`:** el slice `bookings` fijado en Context.md 8.4 no incluye estos campos, aunque la paginación de My Bookings los necesita (sección 5.4).
