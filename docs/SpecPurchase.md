# SpecPurchase.md — Especificación del flujo de compra (Stepper de 5 pasos) de TicketFlow

> Basado en `Context.md` (PRD TicketFlow v1.0.0), secciones 5.4 (Purchase Flow), 6.2 (Purchase Flow State), 9 (Non-Functional Requirements) y 3.2 (Endpoints).
> Documento agnóstico de framework — aplica igual a React, Angular o Vue (sección 3.3 del PRD). Todo el código se expresa en JS plano.
>
> ⚠️ Nota: el encabezado de la solicitud indicaba "arquitecto senior de [framework]" sin especificar cuál. Como el propio encargo pide el documento **sin sintaxis de framework**, esto no afecta el contenido — se mantiene 100% agnóstico, igual que `SpecHttp.md`, `SpecAuth.md` y `SpecLayout.md`.

---

## 1. FSM (Finite State Machine) del stepper de 5 pasos

### 1.1 Estados y transiciones (PRD 6.2, literal)

```
[step-1: select event]
      ↓ event selected
[step-2: your details]
      ↓ details confirmed
[step-3: select seat]
      ↓ seat selected
[step-4: payment]
      ↓ payment approved (90%)
[step-5: confirmation]
      ↓ payment declined (10%)
[step-4: payment — error state]
```

> Nota literal del PRD: *"Steps can be navigated backwards (1→2→3→4) but not from step 5."*

### 1.2 Tabla de transiciones

| Estado actual | Evento | Estado siguiente | Guarda / condición |
|---|---|---|---|
| `step-1` | `EVENT_SELECTED` | `step-2` | Un evento debe estar seleccionado (Next deshabilitado hasta entonces — PRD 5.4 Step 1) |
| `step-2` | `DETAILS_CONFIRMED` | `step-3` | Todos los campos del formulario son válidos (Form Schema, sección 2) |
| `step-3` | `SEAT_SELECTED` | `step-4` | Un asiento debe estar seleccionado (Next deshabilitado hasta entonces — PRD 5.4 Step 3) |
| `step-4` | `PAYMENT_APPROVED` | `step-5` | Respuesta de `POST /payment/process` con aprobación (90%) → dispara `POST /bookings` encadenado (sección 6) |
| `step-4` | `PAYMENT_DECLINED` | `step-4` (estado de error) | Respuesta con rechazo (10%) → mostrar *"Your payment was declined. Please try again."* y reactivar botón |
| `step-2`, `step-3`, `step-4` | `BACK` | Estado anterior (`step-1`→`step-3`) | Navegación hacia atrás permitida solo entre 1↔2↔3↔4 |
| `step-5` | `BACK` | *(no permitido)* | El PRD indica explícitamente que no se puede retroceder desde el paso 5 |
| `step-5` | `BUY_ANOTHER` | `step-1` | Botón "Buy another" (PRD 5.4 Step 5) — resetea el stepper |
| `step-5` | `VIEW_TICKETS` | *(sale del stepper)* | Botón "View my tickets" → navega a `/bookings` (fuera de la FSM del stepper) |

### 1.3 Definición declarativa de la FSM

```js
// purchase/purchaseFsm.js
export const purchaseFsm = {
  initial: 'step-1',
  states: {
    'step-1': {
      on: { EVENT_SELECTED: 'step-2' },
    },
    'step-2': {
      on: { DETAILS_CONFIRMED: 'step-3', BACK: 'step-1' },
    },
    'step-3': {
      on: { SEAT_SELECTED: 'step-4', BACK: 'step-2' },
    },
    'step-4': {
      on: {
        PAYMENT_APPROVED: 'step-5',
        PAYMENT_DECLINED: 'step-4', // permanece, con flag de error
        BACK: 'step-3',
      },
    },
    'step-5': {
      on: { BUY_ANOTHER: 'step-1' },
      // Sin transición BACK — estado terminal del stepper (PRD 6.2)
    },
  },
};
```

Este módulo es puro y no conoce HTTP, formularios ni componentes visuales — solo describe transiciones válidas (Separation of Concerns: la FSM decide "a qué estado se puede ir", no "cómo se valida" ni "cómo se pinta").

---

## 2. Form Schema Validation por paso

El PRD no define expresiones regulares ni reglas de validación exhaustivas — solo indica qué campos son obligatorios y su formato de presentación. Los esquemas siguientes se derivan literalmente de lo que el PRD describe; donde el PRD no da una regla explícita (ej. formato de email), se marca como propuesta razonable.

### 2.1 Step 1 — Select Event
- No hay formulario; la validación es de **selección**, no de campos.

```js
{ selectedEventId: { required: true } }
```
- Regla (PRD 5.4 Step 1): "Next button disabled until an event is selected."

### 2.2 Step 2 — Your Details
Campos según PRD 5.4 Step 2: *"First name, Last name, Email, Phone — All fields required."*

```js
const step2Schema = {
  firstName: { required: true, type: 'string' },
  lastName: { required: true, type: 'string' },
  email: { required: true, type: 'string' /* , format: 'email' — no especificado en Context.md, se recomienda validar formato */ },
  phone: { required: true, type: 'string' /* formato no especificado en Context.md */ },
};
```
> ⚠️ El PRD solo exige "required" para estos 4 campos (5.4 Step 2). No especifica formato de email ni de teléfono — se propone validación de formato como buena práctica, pero **no es un requisito documentado**.

### 2.3 Step 3 — Select Your Seat
- No hay formulario; la validación es de **selección**, no de campos.

```js
{ selectedSeatId: { required: true } }
```
- Regla (PRD 5.4 Step 3): "Next button disabled until a seat is selected."

### 2.4 Step 4 — Payment
Campos según método de pago (PRD 5.4 Step 4):

```js
const step4SchemaCreditCard = {
  method: { required: true, enum: ['credit_card', 'paypal'] },
  cardNumber: { required: true, format: 'XXXX XXXX XXXX XXXX' }, // auto-formateado, PRD 5.4
  expirationDate: { required: true, format: 'MM/YY' },           // PRD 5.4
  cvv: { required: true, length: 3 },                            // "3 digits", PRD 5.4
  cardholderName: { required: true, type: 'string' },
};

const step4SchemaPaypal = {
  method: { required: true, enum: ['credit_card', 'paypal'] },
  // El PRD solo indica "shows a simulated redirect button" para PayPal —
  // no define campos adicionales de formulario.
};
```
- Regla (PRD 5.4, Pay button behavior, paso 1): "Validate form fields" antes de deshabilitar el botón y llamar a `POST /payment/process`.

### 2.5 Step 5 — Confirmation
- Sin formulario. Los datos provienen directamente de la respuesta de `POST /bookings` (PRD 5.4 Step 5) — "no additional fetch needed".

### 2.6 Aislamiento del validador (Separation of Concerns)
El validador de cada paso es un módulo independiente del componente visual del formulario y de la FSM: la FSM solo pregunta `isStepValid(step, data)` antes de disparar el evento de transición (`DETAILS_CONFIRMED`, etc.), sin conocer las reglas internas de cada esquema.

```js
// purchase/formSchemas.js
export function validateStep(step, data) {
  const schema = schemasByStep[step]; // step2Schema, step4SchemaCreditCard, etc.
  return runValidation(schema, data); // { valid: boolean, errors: {...} }
}
```

---

## 3. Lazy Loading de imágenes

**Regla literal del PRD (sección 9, Non-Functional Requirements):**
> "Performance: Images lazy-loaded, API calls debounced where applicable."

**Contexto de uso (PRD 5.4 Step 1):** cada tarjeta de evento muestra una imagen de 400x400 PNG servida desde un CDN de GitHub.

### 3.1 Aplicación
- El grid de eventos (Step 1) es el punto principal de aplicación, ya que puede listar hasta 20 eventos (PRD sección 4, Seed Data) con una imagen cada uno.
- Estrategia agnóstica de framework — usar el atributo nativo de carga diferida del navegador como base:

```html
<img src="[event.imageUrl]" alt="[event.artistName]" loading="lazy" width="400" height="400" />
```

> El PRD no especifica si se requiere una librería de intersección adicional (ej. `IntersectionObserver` manual) más allá de `loading="lazy"` nativo — se documenta el atributo nativo por ser la implementación mínima que satisface el requisito de "images lazy-loaded" sin añadir dependencias no mencionadas en el PRD.

### 3.2 Separación de responsabilidad
El comportamiento de lazy loading pertenece exclusivamente al componente de presentación de la tarjeta de evento — no debe mezclarse con la lógica de fetching de `GET /events` ni con la caché de eventos (sección 4).

---

## 4. In-Memory Cache de eventos

> ⚠️ **Nota de fidelidad al contexto:** Context.md **no define** una estrategia de caché para `GET /events`. Lo único documentado sobre reutilización de datos es en el Step 2 ("On mount → `GET /users/me` (or use cached data from login response)", PRD 5.4), que se refiere a datos de **usuario**, no de eventos.
>
> Lo siguiente es una **propuesta de arquitectura** para evitar refetchear `GET /events` en escenarios previsibles del propio PRD (por ejemplo, "Buy another" en Step 5 vuelve a Step 1, y la navegación hacia atrás 1↔2↔3↔4 puede regresar a Step 1). No es un requisito explícito — se marca como tal.

### 4.1 Propuesta
- Cachear en memoria (no en `localStorage`, ya que el PRD 9 solo especifica `localStorage` para el token, sección "Token storage") la respuesta de `GET /events` durante la sesión activa del stepper.
- Invalidar la caché al hacer logout (PRD 6.1, transición `[authenticated] → [unauthenticated]`) o al recargar la página (memoria, no persistente).

```js
// purchase/eventsCache.js
let cachedEvents = null;

export async function getEvents(httpClient) {
  if (cachedEvents) {
    return cachedEvents;
  }
  const response = await httpClient.get('/events');
  cachedEvents = response.data;
  return cachedEvents;
}

export function clearEventsCache() {
  cachedEvents = null;
}
```

### 4.2 Justificación y límites
- Reduce llamadas redundantes cuando el usuario navega 1→2→1 (retroceso) o usa "Buy another" (Step 5 → Step 1).
- **No** cachea `GET /events/:id/seats` — el PRD indica que ese endpoint refleja disponibilidad de asientos en tiempo real (Step 3), y el propio PRD excluye explícitamente el "real-time seat locking" del alcance (sección 10), pero no excluye que la disponibilidad deba reconsultarse; cachear asientos podría mostrar datos obsoletos. **Este es un límite de diseño propuesto, no confirmado por el PRD.**

---

## 5. Idempotency Key en el pago

Esta sección es consistente con la propuesta ya documentada en `SpecHttp.md` (sección 4) — se resume aquí en el contexto específico del stepper.

> ⚠️ Igual que en `SpecHttp.md`: Context.md **no define** un mecanismo de Idempotency Key. El PRD solo documenta que, ante rechazo de pago (10%), el botón se reactiva para reintento (PRD 5.4), lo que motiva esta propuesta externa.

### 5.1 Generación ligada al ciclo de vida del stepper
```js
// purchase/idempotency.js
import { v4 as uuidv4 } from 'uuid';

let currentPurchaseKey = null;

export function getOrCreatePurchaseKey() {
  if (!currentPurchaseKey) {
    currentPurchaseKey = uuidv4();
  }
  return currentPurchaseKey;
}

// Se invoca al transicionar step-5 -> step-1 (BUY_ANOTHER)
// o al reiniciar el stepper desde cero.
export function resetPurchaseKey() {
  currentPurchaseKey = null;
}
```

### 5.2 Regla de aplicación
| Evento de la FSM | Acción sobre la Idempotency Key |
|---|---|
| Entrada a `step-4` (primera vez) | Generar clave nueva si no existe |
| `PAYMENT_DECLINED` (reintento dentro de `step-4`) | Reutilizar la misma clave |
| `BUY_ANOTHER` (`step-5` → `step-1`) | `resetPurchaseKey()` — nueva compra, nueva clave |

Header enviado en `POST /payment/process` (y propuesto también para `POST /bookings`, ya que es la segunda llamada de la cadena — ver sección 6):
```
Idempotency-Key: <uuid-v4>
```

---

## 6. Llamadas API encadenadas (PRD 5.4)

**Regla literal del PRD ("What it teaches", Step 4):**
> "Chained API calls (payment → booking)."

### 6.1 Secuencia documentada
1. `POST /payment/process` — delay simulado de 2–5s.
2. **Si aprueba (90%):** `POST /bookings` → transición `PAYMENT_APPROVED` → `step-5`.
3. **Si rechaza (10%):** no se llama a `/bookings` → transición `PAYMENT_DECLINED` → permanece en `step-4` con mensaje de error.

```js
// purchase/paymentFlow.js
import httpClient from '../http/client';
import { getOrCreatePurchaseKey } from './idempotency';

export async function processPurchase(paymentData, bookingData) {
  const idempotencyKey = getOrCreatePurchaseKey();

  const paymentResponse = await httpClient.post(
    '/payment/process',
    paymentData,
    { headers: { 'Idempotency-Key': idempotencyKey } }
  );

  // El PRD no detalla el código exacto de rechazo aquí (ver SpecHttp.md,
  // sección 3.2 — el 402 se documenta como manejo local del componente de pago).
  if (!paymentResponse.data.approved) {
    throw new PaymentDeclinedError('Your payment was declined. Please try again.');
  }

  const bookingResponse = await httpClient.post(
    '/bookings',
    bookingData,
    { headers: { 'Idempotency-Key': idempotencyKey } }
  );

  return bookingResponse.data; // alimenta Step 5 directamente (PRD 5.4)
}
```

### 6.2 Separación de responsabilidad
- `paymentFlow` orquesta la cadena, pero no conoce la FSM del stepper ni el formulario — recibe datos ya validados (sección 2) y devuelve un resultado que el orquestador del stepper traduce en un evento de la FSM (`PAYMENT_APPROVED` / `PAYMENT_DECLINED`).
- Ni `eventsCache` ni el validador de formularios participan de esta cadena — cada módulo permanece independiente.

---

## 7. Diagrama Mermaid — FSM del stepper

```mermaid
stateDiagram-v2
    [*] --> step1

    step1: Step 1 - Select Event
    step2: Step 2 - Your Details
    step3: Step 3 - Select Seat
    step4: Step 4 - Payment
    step4error: Step 4 - Payment (error state)
    step5: Step 5 - Confirmation

    step1 --> step2: EVENT_SELECTED
    step2 --> step1: BACK
    step2 --> step3: DETAILS_CONFIRMED
    step3 --> step2: BACK
    step3 --> step4: SEAT_SELECTED
    step4 --> step3: BACK
    step4 --> step5: PAYMENT_APPROVED (90%)\n[POST /payment/process -> POST /bookings]
    step4 --> step4error: PAYMENT_DECLINED (10%)
    step4error --> step4: reintento\n[misma Idempotency-Key]

    step5 --> step1: BUY_ANOTHER\n[resetPurchaseKey]
    step5 --> [*]: VIEW_TICKETS\n[navega a /bookings, sale del stepper]

    note right of step5
        Estado terminal del stepper:
        no admite BACK (regla explícita del PRD 6.2)
    end note
```

---

## 8. Resumen de trazabilidad con Context.md

| Sección de este documento | Fuente en Context.md |
|---|---|
| FSM del stepper (estados y transiciones) | 6.2 (literal) |
| Form Schema Validation | 5.4 (campos y reglas "required"/"disabled until") por cada paso |
| Lazy Loading de imágenes | 9 (Performance), 5.4 Step 1 (imagen 400x400 PNG) |
| In-Memory Cache de eventos | ⚠️ No documentado — propuesta externa motivada por 5.4 Step 5 ("Buy another") y navegación hacia atrás (6.2) |
| Idempotency Key | ⚠️ No documentado — propuesta externa, consistente con `SpecHttp.md` sección 4 |
| Llamadas API encadenadas | 5.4 Step 4 ("What it teaches": Chained API calls) |
| Diagrama Mermaid de la FSM | Elaborado a partir de 6.2 |

> ⚠️ **Aclaraciones de fidelidad al contexto:**
> 1. El formato exacto de validación de `email` y `phone` en Step 2 no está definido en Context.md — solo su obligatoriedad.
> 2. La caché en memoria de eventos y la Idempotency Key son adiciones de arquitectura no solicitadas explícitamente por el PRD como mecanismo, aunque sí fueron pedidas como entregable en este encargo — se documentan como propuestas razonables, claramente diferenciadas de los requisitos literales del PRD.
