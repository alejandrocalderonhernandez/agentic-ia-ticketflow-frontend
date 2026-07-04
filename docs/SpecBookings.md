# SpecBookings — My Bookings (`/bookings`)

> **Fuente:** Context.md 5.5 (My Bookings), 6.3 (Booking State Machine), 8.4 (slice `bookings`). Contrato de datos: `ticketflow-api.postman_collection.json` (Context.md 3.2.1).
>
> **Este documento consume, no redefine**, el slice `bookings` (`filters`, `page`, `limit`, `items`) — definido en Context.md 8.4 y ya descrito en `SpecState.md` sección 5. Este Spec detalla la sincronización con la URL, el debounce, la paginación y la FSM de cancelación con su estrategia de revalidación, sin cambiar los campos del slice.
>
> Documento agnóstico de framework de UI — no usa sintaxis de React, Angular ni Vue.

---

## 1. URL as State — filtros

Context.md 5.5 es explícito: **"Los filtros se serializan como URL query params — la URL es la source of truth"**.

| Filtro (UI) | Tipo | Query param | Confirmado en |
|---|---|---|---|
| Búsqueda por evento | Text input | `eventName` | Context.md 5.5 / Postman collection |
| Status | Select dropdown | `status` | Context.md 5.5 / Postman collection (`confirmed \| pending \| cancelled`) |
| Date from | Date picker | `dateFrom` | Context.md 5.5 / Postman collection (`YYYY-MM-DD`, inclusive) |
| Date to | Date picker | `dateTo` | Context.md 5.5 / Postman collection (`YYYY-MM-DD`, inclusive) |
| — | — | `page` | Postman collection (default `1`) |
| — | — | `limit` | Postman collection (default `10`, máximo `50`, clamped por el servidor) |

**Consecuencia directa de "la URL es la source of truth":** los campos `filters`, `page` y `limit` del slice `bookings` deben mantenerse sincronizados con estos query params en ambas direcciones:
- Un cambio en la URL (navegación, botón atrás/adelante del navegador, un enlace compartido) actualiza el slice y dispara `GET /bookings` con esos valores.
- Un cambio en el slice originado por interacción del usuario (escribir en el buscador, elegir un status, elegir fechas, cambiar de página) actualiza la URL correspondiente.

El mecanismo concreto de esa sincronización (listener de ruta, efecto reactivo, etc.) depende del framework y no se define en este documento agnóstico.

---

## 2. Debounce en `eventName`

Context.md 5.5 documenta esto como una decisión abierta: **"Los filtros se aplican en tiempo real (con debounce) o mediante botón submit — TBD según framework."**

El encargo pide documentar específicamente el comportamiento de debounce para el campo de búsqueda por evento (`eventName`). Esto resuelve esa decisión abierta **para este campo puntual**, optando por la rama de "tiempo real con debounce" — una de las dos opciones que el propio Context.md ya contempla como válidas.

**Justificación de por qué esto aplica solo a `eventName`:** es el único filtro que es un input de texto libre, donde cada tecla presionada generaría una request si se aplicara sin demora. Los otros tres filtros (`status`, `dateFrom`, `dateTo`) son controles discretos (select / date picker) que cambian de valor en un solo evento, no en una secuencia continua de eventos — no tienen la misma necesidad de debounce, y Context.md no indica lo contrario.

**Flujo:**
1. El usuario escribe en el campo de búsqueda por evento.
2. Se espera una pausa en el tecleo (el debounce) antes de:
   - Actualizar el query param `eventName` en la URL (sección 1).
   - Actualizar `filters.eventName` en el slice.
   - Disparar `GET /bookings?eventName=<valor>&...` con el resto de filtros/paginación vigentes.
3. Si el usuario sigue escribiendo antes de que la pausa se cumpla, el temporizador del debounce se reinicia y no se dispara ninguna request intermedia.

> Context.md no especifica la duración exacta del debounce en milisegundos — se señala como pendiente (sección 9).

---

## 3. Paginación

Confirmado en el Postman collection para `GET /bookings`:

| Query param | Default | Límite |
|---|---|---|
| `page` | `1` | — |
| `limit` | `10` | Máximo `50` (clamped por el servidor) |

Respuesta:
```json
{ "data": [ ... ], "pagination": { "page": 1, "limit": 10, "total": 2, "totalPages": 1 } }
```

**Barra de paginación inferior:** Previous, números de página, Next (Context.md 5.5). Cambiar de página actualiza el query param `page` (sección 1), actualiza `slice.page`, y dispara `GET /bookings` con los mismos `filters`/`limit` vigentes y el nuevo `page`.

> **Gap ya señalado en `SpecState.md` sección 5.4, reiterado aquí por ser directamente relevante:** el slice `bookings` fijado en Context.md 8.4 solo declara `filters`, `page`, `limit`, `items` — no incluye `total` ni `totalPages`, aunque la barra de paginación los necesita para calcular cuántos números de página mostrar. No se inventa un campo adicional al slice; se señala como pendiente (sección 9).
>
> Context.md tampoco especifica si cambiar un filtro reinicia `page` a `1` — se señala como pendiente (sección 9), no se asume ese comportamiento aunque sea una práctica común.

---

## 4. FSM de bookings — usando el slice `bookings` (8.4)

### 4.1 Nivel de lista

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> loading: mount /bookings, o cambio de\nfilters/page/limit (secciones 1-3)\nGET /bookings?filters&page&limit
    loading --> vacio: 200 OK, data = []\nEstado vacío (Context.md 5.5)
    loading --> con_datos: 200 OK, data.length > 0\nmutación: items
    vacio --> loading: cambio de filtros
    con_datos --> loading: cambio de filtros o de página
```

**Estado vacío** (Context.md 5.5): ilustración + mensaje *"Aún no tienes reservaciones"* + botón CTA **Buy your first ticket** → navega a `/buy`.

Errores globales de esta llamada (`401`, `403`, `500`) ya están cubiertos por el response interceptor (`SpecHttp.md` sección 3.2) — no se redefinen aquí.

### 4.2 Nivel de ítem — Booking State Machine (Context.md 6.3)

```
[confirmed] ──→ [cancelled]  (terminal — non-reversible)
[pending]   ──→ [cancelled]  (terminal — non-reversible)
[cancelled] ──→ ✗ (no puede transicionar — devuelve 409)
```

El botón de cancelar solo es visible/habilitado si el `status` del ítem es `confirmed` o `pending` (Context.md 5.5) — la UI ya previene la mayoría de los intentos inválidos, pero el backend es la fuente de verdad final (sección 5).

---

## 5. Optimistic Update al cancelar y Revalidación posterior

### 5.1 Por qué no basta una actualización optimista simple

El Postman collection confirma que la cancelación **no es idempotente**: cancelar dos veces el mismo booking devuelve `409 INVALID_TRANSITION`, no `200`. Esto significa que si el estado local de `items` está desactualizado respecto al backend (otra pestaña ya canceló el mismo booking, o el usuario alcanzó a interactuar antes de que el botón se deshabilitara), el intento de cancelación puede fallar aunque la UI mostrara el botón como disponible.

### 5.2 Secuencia

1. El usuario hace click en **Cancelar** sobre un ítem con `status` `confirmed` o `pending`.
2. Se muestra el modal de confirmación: *"¿Seguro que quieres cancelar esta reservación?"* (Context.md 5.5, texto literal).
3. Al confirmar → `PATCH /bookings/:id/cancel`.
4. **En éxito (`200`):**
   ```json
   { "id": "TF-001", "status": "cancelled", "cancelledAt": "2026-07-04T16:00:00.000Z" }
   ```
   Se actualiza únicamente el ítem correspondiente dentro de `items`, con el nuevo `status` y `cancelledAt` — esta es la "optimistic update" que documenta Context.md 5.5 (*"En éxito → actualizar el status de la fila en la tabla (optimistic update)"*), aplicada tras la confirmación del servidor.
5. **En error `409 INVALID_TRANSITION`:**
   ```json
   { "error": "INVALID_TRANSITION", "message": "This booking cannot be cancelled in its current state" }
   ```
   El estado local de ese ítem estaba desincronizado del backend. Se aplica **revalidación**, no reintento:
   - Se descarta cualquier mutación local que se hubiera aplicado por anticipado sobre ese ítem.
   - Se vuelve a ejecutar `GET /bookings` con los `filters`, `page` y `limit` **actuales** del slice (sección 1), para traer el estado real de la página visible.
   - `items` se reemplaza por completo con la respuesta revalidada.
6. **En error `404 BOOKING_NOT_FOUND`:**
   ```json
   { "error": "BOOKING_NOT_FOUND", "message": "Booking not found" }
   ```
   Mismo principio de revalidación que en el punto 5 — el booking ya no existe o no pertenece al usuario, así que la única fuente confiable es un nuevo `GET /bookings`.

> Context.md no especifica el texto exacto del mensaje de error que debe mostrarse al usuario ante `409 INVALID_TRANSITION` o `404 BOOKING_NOT_FOUND` (a diferencia del texto del modal de confirmación, que sí está documentado literalmente) — se señala como pendiente (sección 9).

### 5.3 Diagrama Mermaid — FSM de cancelación con Optimistic Update y Revalidación

```mermaid
stateDiagram-v2
    [*] --> confirmed_o_pending: item con status confirmed/pending\n(botón Cancelar visible)

    confirmed_o_pending --> modal_confirmacion: click en Cancelar
    modal_confirmacion --> confirmed_o_pending: usuario cancela el modal
    modal_confirmacion --> cancelando: usuario confirma\nPATCH /bookings/:id/cancel

    cancelando --> cancelled: 200 OK\nOptimistic Update:\nmutación local del ítem\n(status + cancelledAt)
    cancelled --> [*]

    cancelando --> revalidando: 409 INVALID_TRANSITION\no 404 BOOKING_NOT_FOUND
    revalidando --> confirmed_o_pending: GET /bookings\ncon filters/page/limit vigentes\nitems reemplazado por completo
    revalidando --> cancelled: GET /bookings revela\nque ya estaba cancelled
```

---

## 6. Errores de negocio relevantes a My Bookings

| Código | Status | Endpoint | Efecto en la FSM |
|---|---|---|---|
| `BOOKING_NOT_FOUND` | 404 | `PATCH /bookings/:id/cancel` | Revalidación (sección 5.2, punto 6) |
| `INVALID_TRANSITION` | 409 | `PATCH /bookings/:id/cancel` | Revalidación (sección 5.2, punto 5) |

Errores genéricos (`401`, `403`, `500`) en `GET /bookings` y `PATCH /bookings/:id/cancel` ya están cubiertos por el response interceptor global (`SpecHttp.md` sección 3.2) — no se redefinen en este documento.

---

## 7. Pendientes de confirmar

- **Duración exacta del debounce (ms) en `eventName`:** no documentada en Context.md.
- **Si cambiar un filtro reinicia `page` a `1`:** no documentado en Context.md.
- **Ubicación de `total`/`totalPages` en el slice `bookings`:** ya señalado en `SpecState.md` sección 5.4; el slice fijado en 8.4 no los incluye pese a que la paginación los necesita.
- **Textos exactos de error para `409 INVALID_TRANSITION` y `404 BOOKING_NOT_FOUND` al cancelar:** no documentados (ya señalado también en `SpecState.md` y `SpecSeatMap.md`).
- **Comportamiento exacto de los date pickers (`dateFrom`/`dateTo`):** no está documentado si el filtro se dispara al seleccionar cada fecha individualmente o solo cuando ambas están completas.
