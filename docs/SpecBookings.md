# SpecBookings.md — Especificación de la pantalla My Bookings de TicketFlow

> Basado en `Context.md` (PRD TicketFlow v1.0.0), sección 5.5 (My Bookings) y sección 6.3 (Booking State Machine).
> Complementa `SpecState.md` (donde `bookingsSlice` y su FSM ya se introdujeron a nivel de store global) — este documento profundiza específicamente en el comportamiento de la pantalla `/bookings`.
> Documento agnóstico de framework — aplica igual a React, Angular o Vue (sección 3.3 del PRD). Todo el código se expresa en JS plano.

---

## 1. URL as State para filtros

**Regla literal del PRD (5.5):**
> "Filters are serialized as URL query params — the URL is the source of truth."

### 1.1 Filtros documentados

| Filtro | Tipo | Query param |
|---|---|---|
| Búsqueda por evento | Texto | `eventName` |
| Estado | Select (`confirmed`\|`pending`\|`cancelled`) | `status` |
| Fecha desde | Date picker | `dateFrom` |
| Fecha hasta | Date picker | `dateTo` |

A esto se suman los parámetros de paginación (sección 3): `page`, `limit`.

### 1.2 Principio: la URL manda, el store es una proyección
El estado de filtros **no se origina** en un store en memoria — se **deriva** de la URL en cada carga/cambio, y cualquier interacción del usuario (escribir en el buscador, cambiar el status) **actualiza primero la URL**, y es ese cambio de URL el que dispara el refetch. Esto evita tener dos fuentes de verdad divergentes (URL vs estado interno).

```js
// bookings/urlState.js
export function readFiltersFromUrl(searchParams) {
  return {
    eventName: searchParams.get('eventName') ?? '',
    status: searchParams.get('status') ?? null,
    dateFrom: searchParams.get('dateFrom') ?? null,
    dateTo: searchParams.get('dateTo') ?? null,
    page: Number(searchParams.get('page') ?? 1),
    limit: Number(searchParams.get('limit') ?? 10), // default 10 — PRD 5.5
  };
}

export function writeFiltersToUrl(currentSearchParams, patch) {
  const next = new URLSearchParams(currentSearchParams);

  Object.entries(patch).forEach(([key, value]) => {
    if (value === null || value === '' || value === undefined) {
      next.delete(key);
    } else {
      next.set(key, String(value));
    }
  });

  // Cambiar cualquier filtro resetea la página a 1 — evita quedar
  // en una página que ya no existe tras acotar los resultados.
  if (!('page' in patch)) {
    next.set('page', '1');
  }

  return next;
}
```

### 1.3 Efecto: refetch impulsado por cambios de URL
```js
// bookings/effects.js
// Pseudocódigo — sin sintaxis de framework. En cualquier framework,
// este efecto se dispara "cuando cambian los searchParams de la URL".
export async function onUrlFiltersChange(httpClient, searchParams) {
  const filters = readFiltersFromUrl(searchParams);
  const response = await httpClient.get('/bookings', { params: filters });
  return response.data; // { items, total, page, limit } — esquema exacto no detallado en Context.md
}
```

> ⚠️ El PRD no especifica el esquema exacto de la respuesta de `GET /bookings` (si incluye `total`, `totalPages`, etc.) — solo que soporta "filters and pagination" (PRD 3.2). Se asume una respuesta con metadatos de paginación por ser el patrón estándar; debe confirmarse contra `http://localhost:3000/api-docs`.

---

## 2. Debounce en `eventName`

**Regla literal del PRD (5.5):**
> "Filters are applied in real time (debounced) or on submit button — TBD per framework."

> ⚠️ **Nota de fidelidad al contexto:** el propio PRD marca esta decisión como **"TBD per framework"** — es decir, Context.md **no fija** si se debe usar debounce o un botón de submit, ni especifica el retardo en milisegundos, ni indica si el debounce aplica a todos los filtros o solo a alguno. Este encargo pide específicamente debounce en `eventName`, lo cual es la interpretación más razonable dentro de lo permitido por el PRD: `eventName` es el único filtro de **texto libre** (los demás son `select` o `date picker`, que no generan un evento por cada tecla), por lo que es el candidato natural para debounce. Esto se documenta como decisión tomada dentro del espacio de ambigüedad que el propio PRD deja abierto, no como un valor que el PRD dicte.

### 2.1 Implementación conceptual
```js
// bookings/debounce.js
export function debounce(fn, delayMs) {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delayMs);
  };
}
```

```js
// bookings/eventNameFilter.js
import { debounce } from './debounce';
import { writeFiltersToUrl } from './urlState';

const DEBOUNCE_MS = 400; // valor propuesto — no especificado en Context.md

export const onEventNameInputChange = debounce((value, searchParams, updateUrl) => {
  const nextParams = writeFiltersToUrl(searchParams, { eventName: value });
  updateUrl(nextParams);
}, DEBOUNCE_MS);
```

### 2.2 Filtros no debounced
- `status`, `dateFrom`, `dateTo` se aplican **inmediatamente** al cambiar (son eventos discretos de un `select`/`date picker`, no tecleo continuo) — no requieren debounce por su propia naturaleza de interacción.

---

## 3. Paginación

**Reglas literales del PRD (5.5):**
> "Controlled by `page` and `limit` query params. Pagination bar at bottom: Previous, page numbers, Next. Default: 10 records per page."

### 3.1 Estado de paginación (deriva de la URL, sección 1)
```js
{ page: 1, limit: 10 } // default limit: 10 — PRD 5.5
```

### 3.2 Navegación de paginación
```js
// bookings/pagination.js
import { writeFiltersToUrl } from './urlState';

export function goToPage(searchParams, updateUrl, targetPage) {
  const nextParams = writeFiltersToUrl(searchParams, { page: targetPage });
  updateUrl(nextParams);
}
```

- **Previous:** `goToPage(current, updateUrl, page - 1)` — deshabilitado si `page === 1`.
- **Next:** `goToPage(current, updateUrl, page + 1)` — deshabilitado si `page` es la última disponible (según metadatos de la respuesta, sección 1.3).
- **Números de página:** cada número invoca `goToPage` con el valor correspondiente.

> El PRD no detalla el rango de números de página a mostrar (ej. ventana de 5 páginas, elipsis, etc.) — esto queda a criterio de implementación visual, sin afectar la lógica de estado aquí descrita.

---

## 4. FSM de Bookings (`confirmed` / `pending` / `cancelled`)

**Regla literal del PRD (6.3, Booking State Machine):**
```
[confirmed] ──→ [cancelled]  (terminal — non-reversible)
[pending]   ──→ [cancelled]  (terminal — non-reversible)
[cancelled] ──→ ✗ (cannot transition — returns 409)
```

### 4.1 Definición declarativa
```js
// bookings/bookingFsm.js
export const bookingFsm = {
  states: {
    confirmed: { on: { CANCEL: 'cancelled' } },
    pending: { on: { CANCEL: 'cancelled' } },
    cancelled: { on: {} }, // terminal — cualquier intento de transición es inválido
  },
};

export function bookingTransition(currentStatus, event) {
  const transitions = bookingFsm.states[currentStatus]?.on ?? {};
  return transitions[event] ?? currentStatus; // sin transición válida -> se mantiene igual
}
```

### 4.2 Badges de estado (PRD 5.5)

| Status | Color |
|---|---|
| `confirmed` | `--color-aurora-green` |
| `pending` | `--color-aurora-yellow` |
| `cancelled` | `--color-aurora-red` |

### 4.3 Regla de visibilidad del botón Cancel (PRD 5.5, literal)
> "Button only visible/enabled if status is `confirmed` or `pending`."

```js
// bookings/cancelButtonVisibility.js
export function canShowCancelButton(status) {
  return status === 'confirmed' || status === 'pending';
}
```

Esta función se apoya directamente en la FSM (sección 4.1): un botón de cancelar solo tiene sentido si existe una transición `CANCEL` válida desde el estado actual.

---

## 5. Optimistic Updates al cancelar

**Regla literal del PRD (5.5, Cancel behavior):**
> "Click → confirmation modal: 'Are you sure you want to cancel this booking?' On confirm → `PATCH /bookings/:id/cancel`. On success → update row status in table (optimistic update)."

### 5.1 Secuencia
1. Click en **Cancel** → abrir modal de confirmación (estado local del componente, no del store — ver `SpecState.md` sección 2.2).
2. Confirmar → aplicar el update optimista **antes o junto con** la llamada a `PATCH /bookings/:id/cancel`.
3. Si la llamada falla, revertir.

```js
// bookings/optimisticCancel.js
import { bookingTransition } from './bookingFsm';

export function applyOptimisticCancel(items, bookingId) {
  return items.map((booking) =>
    booking.id === bookingId
      ? { ...booking, status: bookingTransition(booking.status, 'CANCEL'), _optimistic: true }
      : booking
  );
}

export function revertOptimisticCancel(items, bookingId, previousStatus) {
  return items.map((booking) =>
    booking.id === bookingId
      ? { ...booking, status: previousStatus, _optimistic: false }
      : booking
  );
}
```

```js
// bookings/cancelBooking.js
import httpClient from '../http/client';
import { applyOptimisticCancel, revertOptimisticCancel } from './optimisticCancel';

export async function cancelBooking(items, bookingId, updateItems) {
  const previous = items.find((b) => b.id === bookingId);
  updateItems(applyOptimisticCancel(items, bookingId));

  try {
    await httpClient.patch(`/bookings/${bookingId}/cancel`);
    // éxito -> el estado optimista ya es el correcto; sección 6 decide si revalidar
  } catch (error) {
    if (error.response?.status === 409) {
      // Ya estaba cancelado en el backend — el estado optimista coincide,
      // no hay nada que revertir, pero sí conviene revalidar (sección 6.3).
      return { conflict: true };
    }
    // Cualquier otro error -> revertir
    updateItems(revertOptimisticCancel(items, bookingId, previous.status));
    throw error;
  }
}
```

---

## 6. Revalidation posterior

> ⚠️ **Nota de fidelidad al contexto:** el PRD documenta explícitamente el *optimistic update* (sección 5) como el mecanismo de actualización tras cancelar, pero **no** describe una revalidación/refetch posterior contra el servidor. Esta sección responde a lo solicitado en este encargo como una capa complementaria, dejando explícito que **no es un requisito literal del PRD**.

### 6.1 Cuándo revalidar
El optimistic update por sí solo puede dejar la vista inconsistente en dos escenarios que el PRD no cubre explícitamente:
1. El filtro activo (`status`) **excluye** `cancelled` → la fila recién cancelada debería desaparecer de la vista filtrada, no solo cambiar de badge.
2. La cancelación devolvió `409` (booking ya cancelado por otra pestaña/sesión) → el estado local podría no coincidir exactamente con el backend (ej. timestamps u otros campos no reflejados por el optimistic update).

### 6.2 Revalidación por cambio de filtro efectivo
```js
// bookings/revalidation.js
export async function revalidateIfNeeded(httpClient, filters, pagination) {
  const filterExcludesCancelled = filters.status && filters.status !== 'cancelled';

  if (!filterExcludesCancelled) {
    return null; // el optimistic update es suficiente, se evita una llamada de red
  }

  const response = await httpClient.get('/bookings', {
    params: { ...filters, ...pagination },
  });

  return response.data; // reemplaza items + metadatos de paginación
}
```

### 6.3 Revalidación por conflicto (`409`)
```js
export async function revalidateSingleBooking(httpClient, items, bookingId) {
  // El PRD no expone un GET /bookings/:id individual (sección 3.2 solo lista
  // GET /bookings, en plural, con filtros). Ante un 409, la alternativa
  // documentable es revalidar la página completa con los filtros actuales.
  const response = await httpClient.get('/bookings', {
    params: { /* filtros y paginación actuales */ },
  });
  return response.data;
}
```

> ⚠️ El PRD no define un endpoint `GET /bookings/:id` (solo aparece `GET /bookings` en plural, PRD 3.2). Por lo tanto, cualquier revalidación puntual de un solo booking debe implementarse como un refetch de la página completa con los filtros vigentes — no como una consulta aislada por id.

---

## 7. Diagrama Mermaid — FSM de Bookings

```mermaid
stateDiagram-v2
    [*] --> confirmed: creado tras pago aprobado\n(POST /bookings)
    [*] --> pending: creado con status inicial pending

    confirmed --> cancelled: CANCEL\n[PATCH /bookings/:id/cancel]\n(optimistic update)
    pending --> cancelled: CANCEL\n[PATCH /bookings/:id/cancel]\n(optimistic update)

    cancelled --> cancelled: CANCEL (repetido)\n⚠ backend responde 409\n(no hay transición real)

    note right of cancelled
        Estado terminal (PRD 6.3):
        no reversible, no admite
        nuevas transiciones
    end note

    note left of confirmed
        Botón "Cancel" visible/habilitado
        solo en confirmed o pending
        (PRD 5.5)
    end note
```

---

## 8. Resumen de trazabilidad con Context.md

| Sección de este documento | Fuente en Context.md |
|---|---|
| URL as State para filtros | 5.5 ("the URL is the source of truth") |
| Debounce en `eventName` | 5.5 (mención genérica "debounced... TBD per framework") — aplicación específica a `eventName` es interpretación de este encargo |
| Paginación (`page`, `limit`, default 10) | 5.5 (literal) |
| FSM de Bookings | 6.3 (literal) |
| Badges de estado | 5.5 (tabla "Status badges") |
| Visibilidad del botón Cancel | 5.5 (literal) |
| Optimistic Update al cancelar | 5.5 (literal) |
| Revalidation posterior | ⚠️ No documentado en el PRD — propuesta solicitada en este encargo |
| Ausencia de `GET /bookings/:id` | 3.2 (tabla de endpoints — solo existe `GET /bookings` en plural) |

> ⚠️ **Aclaraciones de fidelidad al contexto:**
> 1. El PRD deja explícitamente abierta la decisión debounce vs submit ("TBD per framework") — se documentó debounce en `eventName` porque fue lo solicitado en este encargo y es la interpretación más consistente con el tipo de campo (texto libre vs selects/date pickers).
> 2. El valor de `400ms` para el debounce es una propuesta razonable, no un valor especificado en Context.md.
> 3. La Revalidation posterior a la cancelación no está descrita en el PRD (que solo pide optimistic update) — se documenta como capa adicional, explícitamente diferenciada.
