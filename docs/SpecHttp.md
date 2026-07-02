# SpecHttp.md — Especificación de la capa HTTP de TicketFlow

> Basado en `Context.md` (PRD TicketFlow v1.0.0), sección 3.2 (Endpoints implementados) y sección 7 (Arquitectura del cliente HTTP).
> Documento agnóstico de framework — aplica igual a React, Angular o Vue (sección 3.3 del PRD).

---

## 1. Configuración base del cliente HTTP (Axios)

Según la sección **7.2** del PRD:

```js
// http/client.js
import axios from 'axios';

const httpClient = axios.create({
  baseURL: 'http://localhost:3000',
  timeout: 10000, // 10000ms
  headers: {
    'Content-Type': 'application/json',
  },
});

export default httpClient;
```

| Parámetro | Valor | Fuente |
|---|---|---|
| `baseURL` | `http://localhost:3000` | PRD 3.1 / 7.2 |
| `timeout` | `10000ms` | PRD 7.2 |
| `Content-Type` | `application/json` | PRD 7.2 |
| Autenticación | Bearer Token (opaco, en memoria en el backend) | PRD 3.1 |

---

## 2. Endpoints (9 en total)

Tabla base tomada literalmente de la sección **3.2** del PRD. El payload de cada endpoint se completa con los campos de formulario/UI descritos en la sección **5** (Screens & Functionality); cuando el PRD no detalla el esquema exacto del body, se indica como **"no especificado en Context.md"**.

### 2.1 `POST /auth/login`
- **Auth:** Público
- **Descripción:** Autentica al usuario y devuelve un token.
- **Payload (request)** — según campos del formulario de Login (PRD 5.2):
```json
{
  "email": "string",
  "password": "string"
}
```
- **Respuesta esperada:** token de sesión (usado luego como `Authorization: Bearer <token>`). El PRD no detalla el esquema exacto de la respuesta.

### 2.2 `POST /auth/logout`
- **Auth:** Protegido (Bearer Token)
- **Descripción:** Revoca el token activo.
- **Payload:** sin body.

### 2.3 `GET /users/me`
- **Auth:** Protegido
- **Descripción:** Obtiene el perfil del usuario autenticado. Se usa en el Sidebar (PRD 5.3) y para pre-rellenar el Step 2 del flujo de compra (PRD 5.4).
- **Payload:** sin body.

### 2.4 `GET /events`
- **Auth:** Protegido
- **Descripción:** Lista todos los eventos disponibles. Se consume en Step 1 del flujo de compra (PRD 5.4).
- **Payload:** sin body.

### 2.5 `GET /events/:id/seats`
- **Auth:** Protegido
- **Descripción:** Devuelve el layout del venue y disponibilidad de asientos (`venueType`, `zones`, `seats`) — Step 3 del flujo de compra (PRD 5.4).
- **Path param:** `id` — id del evento.
- **Payload:** sin body.

### 2.6 `POST /payment/process`
- **Auth:** Protegido
- **Descripción:** Simula el pago (delay de 2–5s, 90% de aprobación) — Step 4 del flujo de compra (PRD 5.4).
- **Payload (request)** — según campos del formulario de pago (PRD 5.4); el PRD no especifica el JSON exacto, solo los campos de UI:
```json
{
  "method": "credit_card | paypal",
  "cardNumber": "string",     // solo si method = credit_card
  "expirationDate": "MM/YY",  // solo si method = credit_card
  "cvv": "string",            // solo si method = credit_card
  "cardholderName": "string"  // solo si method = credit_card
}
```
- **Respuesta:** aprobación (90%) o rechazo (10%, HTTP `402` según PRD 7.1).
- ⚠️ *El monto/total y la referencia del evento-asiento a incluir en este payload no están definidos explícitamente en Context.md — se infieren del Order Summary del Step 4, pero deben confirmarse contra la documentación real del backend (`/api-docs`).*

### 2.7 `POST /bookings`
- **Auth:** Protegido
- **Descripción:** Crea una reserva tras un pago exitoso (llamada encadenada pago → booking, PRD 5.4).
- **Payload:** no especificado en Context.md. El PRD solo indica que la respuesta de este endpoint alimenta directamente el Step 5 (Confirmación) sin fetch adicional, e incluye al menos: nombre/fecha del evento, asiento, total, booking ID (`TF-XXXXXX`).

### 2.8 `GET /bookings`
- **Auth:** Protegido
- **Descripción:** Lista las reservas del usuario con filtros y paginación (PRD 5.5).
- **Query params** (serializados en la URL — "la URL es la fuente de verdad"):

| Param | Tipo | Origen |
|---|---|---|
| `eventName` | string | Filtro "Search by event" |
| `status` | string (`confirmed`\|`pending`\|`cancelled`) | Filtro "Status" |
| `dateFrom` | date | Filtro "Date from" |
| `dateTo` | date | Filtro "Date to" |
| `page` | number | Paginación (default no fijado como 1 en PRD, pero implícito) |
| `limit` | number | Paginación — default `10` (PRD 5.5) |

- **Payload:** sin body (GET con query string).

### 2.9 `PATCH /bookings/:id/cancel`
- **Auth:** Protegido
- **Descripción:** Cancela una reserva. Solo válido si el estado es `confirmed` o `pending` (transición terminal, no reversible — PRD 6.3). Si ya está `cancelled`, el backend devuelve `409`.
- **Path param:** `id` — id de la reserva.
- **Payload:** sin body.

---

## 3. HTTP Interceptors (PRD sección 7.1)

### 3.1 Request Interceptor
- Adjunta `Authorization: Bearer <token>` a toda petición protegida.
- El token se lee desde almacenamiento (`localStorage`, según PRD 9 — "Token storage: localStorage for persistence across tabs").

```js
httpClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('tf_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
```

### 3.2 Response Interceptor
Reglas literales del PRD 7.1:

| Código | Acción |
|---|---|
| `401` | Limpiar token → redirigir a `/login` |
| `403` | Mostrar toast: *"No tienes permiso para esta acción"* |
| `500` | Mostrar toast: *"Ocurrió un error inesperado. Inténtalo de nuevo."* |
| `402` (pago rechazado) | **No** se maneja globalmente — se gestiona localmente en el componente de pago (Step 4), mostrando: *"Your payment was declined. Please try again."* (PRD 5.4) |

```js
httpClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;

    switch (status) {
      case 401:
        localStorage.removeItem('tf_token');
        window.location.href = '/login';
        break;
      case 403:
        showToast('No tienes permiso para esta acción');
        break;
      case 500:
        showToast('Ocurrió un error inesperado. Inténtalo de nuevo.');
        break;
      case 402:
        // Intencionalmente no manejado aquí.
        // Se propaga para que el componente de pago (Step 4) lo capture.
        break;
      default:
        break;
    }

    return Promise.reject(error);
  }
);
```

---

## 4. Idempotency Key para el pago

> ⚠️ **Nota de fidelidad al contexto:** Context.md **no define** un mecanismo de Idempotency Key. Lo que sí documenta (PRD 5.4) es que, ante un rechazo de pago (10% de los casos), el botón de pago se **reactiva** para reintento (*"re-enable button"*), lo cual introduce riesgo de doble cobro/doble creación de booking en reintentos accidentales por parte del usuario.
>
> Lo siguiente es una **propuesta de arquitectura** (conocimiento externo al PRD, no un requisito documentado) para cubrir ese riesgo. Debe confirmarse si el backend mock (`/api-docs`) realmente soporta este header antes de implementarla.

### 4.1 Propuesta
- Generar una **Idempotency Key** (UUID v4) por cada intento de flujo de compra, en el momento en que el usuario entra al Step 4 (Payment).
- Reutilizar la **misma clave** en reintentos del mismo intento de compra (mismo evento + asiento + usuario), para que el backend pueda deduplicar si el request se repite.
- Generar una **nueva clave** solo si el usuario reinicia el stepper (botón "Buy another", PRD 5.4 Step 5) o vuelve a Step 1.

### 4.2 Header propuesto
```
Idempotency-Key: <uuid-v4>
```

### 4.3 Aplicación mediante interceptor de request
```js
httpClient.interceptors.request.use((config) => {
  if (config.url === '/payment/process' && config.method === 'post') {
    config.headers['Idempotency-Key'] =
      getOrCreateIdempotencyKey(); // recupera/crea la clave del intento actual
  }
  return config;
});
```

### 4.4 Alcance
- Aplica únicamente a `POST /payment/process` (y, si el backend lo soporta, también a `POST /bookings`, ya que es la segunda llamada de la cadena pago → booking descrita en PRD 5.4).
- **Pendiente de confirmación:** el PRD no indica si el backend mock valida o ignora este header. Se recomienda verificar en `http://localhost:3000/api-docs`.

---

## 5. Diagrama Mermaid — Flujo de interceptores

```mermaid
sequenceDiagram
    participant UI as Componente UI
    participant Req as Request Interceptor
    participant API as Backend (localhost:3000)
    participant Res as Response Interceptor

    UI->>Req: Llamada HTTP (ej. GET /bookings)
    Req->>Req: Adjuntar Authorization: Bearer token
    Req->>Req: ¿Es POST /payment/process? -> Adjuntar Idempotency-Key
    Req->>API: Request saliente

    API-->>Res: Response (status code)

    alt status 2xx
        Res-->>UI: Respuesta exitosa
    else status 401
        Res->>Res: Limpiar token
        Res-->>UI: Redirigir a /login
    else status 402 (solo en /payment/process)
        Res-->>UI: Propagar error (manejo local en Step 4)
    else status 403
        Res->>Res: Toast "No tienes permiso para esta acción"
        Res-->>UI: Rechazar promesa
    else status 500
        Res->>Res: Toast "Ocurrió un error inesperado. Inténtalo de nuevo."
        Res-->>UI: Rechazar promesa
    else status 409 (ej. cancelar booking ya cancelado)
        Res-->>UI: Rechazar promesa (manejo local)
    end
```

---

## 6. Resumen de trazabilidad con Context.md

| Sección de este documento | Fuente en Context.md |
|---|---|
| Configuración base Axios | 7.2 |
| 9 endpoints | 3.2 (tabla), 5.2–5.5 (payloads inferidos de formularios) |
| Request/Response Interceptors | 7.1 |
| Idempotency Key | ⚠️ No documentado — propuesta externa, requiere validación |
| Diagrama de interceptores | Elaborado a partir de 7.1 y 5.4 (flujo de pago con reintento) |
