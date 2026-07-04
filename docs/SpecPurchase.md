# SpecPurchase — Purchase Flow (Stepper de 5 Pasos)

> **Fuente:** Context.md 5.4 (Purchase Flow), 6.2 (FSM del Purchase Flow), 8.4 (slice `purchase`). Contrato de datos: `ticketflow-api.postman_collection.json` (Context.md 3.2.1).
>
> **Este documento consume, no redefine:**
> - El slice `purchase` (`selectedEvent`, `contactDetails`, `selectedSeat`, `paymentResult`) — definido en Context.md 8.4 y traducido en `SpecState.md` sección 3. Aquí se detalla la lógica de validación y las guardas de transición que ese slice necesita, sin cambiar sus campos.
> - El mecanismo de Idempotency Key (reenvío de `transactionId`) — definido y explicado por completo en `SpecHttp.md` sección 4. Aquí solo se indica en qué punto exacto del stepper se aplica.
>
> Documento agnóstico de framework de UI — no usa sintaxis de React, Angular ni Vue.

---

## 1. FSM del stepper — guardas de transición por paso

Basada en Context.md 6.2, con las condiciones de entrada/salida y las mutaciones del slice `purchase` documentadas explícitamente en Context.md 5.4:

| Paso | Condición de entrada (guarda) | Condición de salida (guarda) | Mutación del slice al salir |
|---|---|---|---|
| 1 — Seleccionar Evento | Ninguna — es el punto de entrada | `selectedEvent` distinto de nulo (botón **Next** deshabilitado hasta seleccionar un evento, Context.md 5.4) | `selectedEvent` |
| 2 — Tus Datos | `selectedEvent` ya establecido | Los 4 campos del formulario completos — *"Todos los campos son obligatorios"* (Context.md 5.4) | `contactDetails` |
| 3 — Seleccionar Asiento | `contactDetails` ya establecido | `selectedSeat` distinto de nulo (botón **Next** deshabilitado hasta seleccionar un asiento, Context.md 5.4) | `selectedSeat` |
| 4 — Payment | `selectedSeat` ya establecido | Pago aprobado (`200` de `POST /payment/process`) **y** booking creado (`201` de `POST /bookings`) | `paymentResult` |
| 5 — Confirmation | `paymentResult` ya establecido (viene de la respuesta de `POST /bookings`, sin fetch adicional — Context.md 5.4) | — (paso terminal del stepper) | Ninguna — solo lectura de los datos ya presentes en el slice |

**Navegación hacia atrás:** permitida entre 1↔2↔3↔4; **no permitida desde el paso 5** (Context.md 6.2).

**Reinicio del slice:** desde el paso 5, el botón **Buy another** reinicia el stepper al Paso 1 (Context.md 5.4) — esto reinicia los 4 campos del slice `purchase` a su estado inicial. Ver `SpecState.md` sección 3.3 para la nota pendiente sobre el efecto de este reinicio en `seatMap`.

---

## 2. Diagrama Mermaid — FSM del stepper

```mermaid
stateDiagram-v2
    [*] --> Paso1

    Paso1: Paso 1 - Seleccionar Evento
    Paso2: Paso 2 - Tus Datos
    Paso3: Paso 3 - Seleccionar Asiento
    Paso4: Paso 4 - Payment
    Paso5: Paso 5 - Confirmation

    Paso1 --> Paso2: evento seleccionado\nmutación selectedEvent
    Paso2 --> Paso1: volver
    Paso2 --> Paso3: campos completos (4/4 obligatorios)\nmutación contactDetails
    Paso3 --> Paso2: volver
    Paso3 --> Paso4: asiento seleccionado\nmutación selectedSeat
    Paso4 --> Paso3: volver

    state Paso4 {
        [*] --> validando_formulario
        validando_formulario --> procesando_pago: formulario válido\nPOST /payment/process
        procesando_pago --> pago_rechazado: 402 PAYMENT_DECLINED (10%)
        pago_rechazado --> validando_formulario: reintentar
        procesando_pago --> creando_booking: 200 approved (90%)\ntransactionId obtenido
        creando_booking --> [*]: 201 Created\nPOST /bookings con\npayment.transactionId (Idempotency Key,\nver SpecHttp.md sección 4)
    }

    Paso4 --> Paso5: booking creado (201)\nmutación paymentResult
    Paso5 --> Paso1: "Buy another"\nreinicio completo del slice
    Paso5 --> [*]: "View my tickets"\n(sale del stepper hacia /bookings)
```

---

## 3. Form Schema Validation por paso

### Paso 1 — Seleccionar Evento
No hay formulario. La única validación es de selección: `selectedEvent` no nulo antes de habilitar **Next** (Context.md 5.4).

### Paso 2 — Tus Datos

| Campo | Origen | Regla documentada |
|---|---|---|
| First name | Prellenado desde `GET /users/me` (`name`), editable | Obligatorio |
| Last name | Prellenado desde `GET /users/me` (`lastname`), editable | Obligatorio |
| Email | Prellenado desde `GET /users/me` (`email`), editable | Obligatorio — *"Los tickets se enviarán aquí"* (Context.md 5.4) |
| Phone | Prellenado desde `GET /users/me` (`phone`), editable | Obligatorio |

Context.md 5.4 documenta únicamente que **"Todos los campos son obligatorios"** — no especifica un formato de validación adicional (por ejemplo, un patrón de email o de teléfono). No se inventa una regla de formato que Context.md no establece; se señala como pendiente en la sección 7.

### Paso 3 — Seleccionar Asiento
No hay formulario. La única validación es de selección: `selectedSeat` no nulo antes de habilitar **Next** (Context.md 5.4).

### Paso 4 — Payment

Dos formularios mutuamente excluyentes, según el método de pago elegido (Context.md 5.4):

**Credit card:**

| Campo | Regla documentada |
|---|---|
| Card number | Obligatorio; autoformateado como `XXXX XXXX XXXX XXXX` |
| Expiration date | Obligatorio; formato `MM/YY` |
| CVV | Obligatorio; 3 dígitos |
| Cardholder name | Obligatorio |

Context.md documenta el **formato de máscara** de estos campos, pero no un algoritmo de validación (por ejemplo, algoritmo de Luhn para el número de tarjeta, o verificación de que la fecha de expiración no esté en el pasado). No se inventa esa lógica — se señala como pendiente.

**PayPal:**
Solo existe un *"botón de redirección simulada"* (Context.md 5.4) — no hay campos de formulario. El comportamiento exacto de esa simulación (qué ocurre tras el click, cuánto dura, si hay una pantalla intermedia) no está detallado en Context.md — se señala como pendiente.

El botón de pago se deshabilita y muestra un spinner mientras se procesa (Context.md 5.4, comportamiento del botón de pago, paso 2).

### Paso 5 — Confirmation
No hay formulario. Los datos mostrados provienen directamente de la respuesta de `POST /bookings`, sin validación adicional.

---

## 4. Lazy Loading

Context.md 10 (Requerimientos No Funcionales) documenta, como único requisito de lazy loading del proyecto: **"Imágenes con lazy-loading"**.

La única superficie del Purchase Flow donde esto aplica es el **grid de event cards del Paso 1** (Context.md 5.4): cada card muestra una imagen PNG 400×400 servida desde GitHub CDN (confirmado en el Postman collection, campo `imageUrl` de `GET /events`, ej. `https://raw.githubusercontent.com/.../bad-liebre.png`). Con 20 eventos en el seed data (Context.md 4), cargar las 20 imágenes de inmediato es innecesario si la mayoría está fuera del viewport inicial.

**Aplicación:** las imágenes de las event cards del Paso 1 se cargan de forma diferida — solo se solicitan al backend (GitHub CDN) cuando la card entra o está próxima a entrar al viewport, en lugar de solicitarlas todas al montar el grid.

Context.md **no documenta** lazy loading a nivel de código (por ejemplo, carga diferida de los componentes de cada paso del stepper) — solo de imágenes. No se extiende el alcance de este requisito más allá de lo que Context.md especifica.

---

## 5. In-Memory Cache de eventos

Context.md no menciona explícitamente una estrategia de caché para `GET /events`. Esta sección se construye a partir de dos hechos que sí están documentados, sin inventar una regla de negocio nueva:

1. **`GET /events` no tiene paginación y siempre devuelve la lista completa** (confirmado en el Postman collection: *"Returns all events ordered by date ASC. No pagination — always returns the full list"*). El seed data es fijo y solo se reinicia al reiniciar el contenedor del backend (Context.md 4 y 3.1) — es decir, dentro de una misma sesión de uso, la respuesta de `GET /events` es idéntica en cada llamada.
2. **Context.md ya documenta este mismo patrón para otro recurso:** el Paso 2 especifica *"Al montar → `GET /users/me` (**o usar datos cacheados desde la respuesta de login**)"* (Context.md 5.4). Esto establece, de forma explícita en el propio documento, que evitar un fetch redundante cuando el mismo dato ya fue obtenido antes en la sesión es un patrón aceptado en este proyecto.

**Aplicación al slice `purchase` / Paso 1:** dado que la navegación hacia atrás (1↔4) es parte de la FSM (sección 1), si el usuario avanza a los Pasos 2, 3 o 4 y luego regresa al Paso 1, el Paso 1 reutiliza la respuesta de `GET /events` ya obtenida en memoria durante esa misma sesión de la Purchase Flow, en lugar de repetir la llamada.

> **Aclaración explícita:** esta sección es una decisión de implementación técnica derivada de los dos hechos documentados arriba, no una regla de negocio ni una funcionalidad descrita literalmente en Context.md como "caché de eventos". Los detalles de invalidación (¿se limpia el caché al hacer "Buy another"? ¿tiene un TTL? ¿se comparte entre pestañas?) **no están documentados** y se señalan como pendientes en la sección 7.

---

## 6. Payload EXACTO de `POST /bookings` e Idempotency Key

### 6.1 Secuencia en el Paso 4

1. `POST /payment/process` con `{ "method": "card" }` o `{ "method": "paypal" }` (payload exacto, `SpecHttp.md` sección 5.7).
2. En éxito (`200`), la respuesta incluye `transactionId` (formato `txn-######`).
3. Ese `transactionId` se reenvía **tal cual**, sin transformarlo, como parte del body de `POST /bookings`, en `payment.transactionId`. Esta reutilización es el mecanismo de Idempotency Key del proyecto — **ya definido y explicado por completo en `SpecHttp.md` sección 4**; no se redefine aquí.

### 6.2 Payload exacto de `POST /bookings` (copia literal del Postman collection)

```json
{
  "eventId": "evt-001",
  "seatId": "sea-002",
  "contactEmail": "sofia.hernandez@ticketflow.com",
  "contactPhone": "+525511223344",
  "payment": {
    "method": "card",
    "transactionId": "txn-583921"
  },
  "total": 150
}
```

Mapeo de este payload contra el slice `purchase` y `seatMap`:

| Campo del payload | Origen |
|---|---|
| `eventId` | `purchase.selectedEvent.id` |
| `seatId` | `purchase.selectedSeat.seatId` (o el identificador equivalente dentro de `seatMap.selectedSeatId`) |
| `contactEmail` | `purchase.contactDetails.email` |
| `contactPhone` | `purchase.contactDetails.phone` |
| `payment.method` | Método elegido en el Paso 4 (`card` \| `paypal`) |
| `payment.transactionId` | `transactionId` devuelto por `POST /payment/process` (sección 6.1) — Idempotency Key |
| `total` | Precio de la zona del asiento seleccionado + service fee (`$8.00`, Context.md 5.4) — campo opcional, el Postman collection confirma que por defecto es `0` si se omite |

### 6.3 Respuesta `201` — mutación de `paymentResult`

```json
{
  "id": "TF-583921",
  "status": "confirmed",
  "total": 150,
  "currency": "USD",
  "contactEmail": "sofia.hernandez@ticketflow.com",
  "paymentMethod": "card",
  "transactionId": "txn-583921",
  "createdAt": "2026-07-04 15:31:00",
  "cancelledAt": null,
  "eventId": "evt-001",
  "eventName": "Bad Liebre",
  "eventDate": "2025-02-15",
  "eventTime": "21:00",
  "location": "Ciudad de México, México",
  "seatId": "sea-002",
  "row": 1,
  "col": 2,
  "zone": "VIP"
}
```

Esta respuesta completa se guarda tal cual en `purchase.paymentResult` y es la fuente de datos del Paso 5 (Context.md 5.4: *"Los datos vienen de la respuesta de `POST /bookings` — no se necesita un fetch adicional"*).

---

## 7. Errores de negocio relevantes al Purchase Flow

| Código | Status | Endpoint | Efecto en la FSM |
|---|---|---|---|
| `PAYMENT_DECLINED` | 402 | `POST /payment/process` | Permanece en Paso 4, estado `pago_rechazado` (sección 2); no se llama a `POST /bookings`; el usuario puede reintentar |
| `SEAT_UNAVAILABLE` | 409 | `POST /bookings` | Ver `SpecState.md` sección 3.2 — comportamiento de UI no documentado en Context.md (pendiente) |
| `EVENT_NOT_FOUND` | 404 | `GET /events/:id/seats` | Ocurre al entrar al Paso 3 si el evento seleccionado ya no existe; Context.md no documenta el comportamiento de UI para este caso (pendiente) |

---

## 8. Pendientes de confirmar

- **Formato de validación de email y teléfono en el Paso 2:** Context.md solo exige que los campos sean obligatorios, sin especificar un patrón de formato.
- **Algoritmo de validación de tarjeta en el Paso 4:** Context.md documenta las máscaras de formato (`XXXX XXXX XXXX XXXX`, `MM/YY`, 3 dígitos), pero no un algoritmo de validación (Luhn, fecha de expiración futura, etc.).
- **Comportamiento exacto del botón de redirección simulada de PayPal:** no está detallado más allá de su existencia.
- **Comportamiento de UI ante `SEAT_UNAVAILABLE` (409) en el Paso 4** y ante `EVENT_NOT_FOUND` (404) al entrar al Paso 3: no documentados en Context.md.
- **Política de invalidación del caché en memoria de `GET /events`:** TTL, comportamiento al hacer "Buy another", y si se comparte entre pestañas — no documentados en Context.md (sección 5).
- **Efecto exacto del reinicio del stepper ("Buy another") sobre el slice `seatMap`:** ya señalado como pendiente en `SpecState.md` sección 3.3; se reitera aquí porque es relevante para el Paso 1 tras el reinicio.
