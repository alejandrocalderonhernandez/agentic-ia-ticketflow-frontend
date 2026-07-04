# SpecHttp — Cliente HTTP de TicketFlow

> **Alcance de este documento (ver Context.md 7.3):** todo lo que forme parte del cliente HTTP en sí mismo — configuración base, interceptors, y el módulo de Token Storage del que dependen — se define aquí de forma completa y autosuficiente. El flujo de autenticación (pantallas de login/logout) **consume** lo definido aquí; no lo redefine.
>
> **Fuente del contrato de datos:** todo payload, código de estado y código de error de este documento proviene directamente de `ticketflow-api.postman_collection.json` (ver Context.md 3.2.1). Ningún campo, endpoint o error fue inferido o inventado. Donde el Postman collection no confirma un detalle, se señala explícitamente como pendiente.
>
> Este documento es agnóstico de framework de UI (no usa sintaxis de React, Angular ni Vue). El punto de integración con cada framework (dónde se instancia el cliente, cómo se dispara la navegación en un 401) se señala como responsabilidad del código de integración específico de cada framework.

---

## 1. Configuración base

Fuente: Context.md 7.2, confirmado sin conflicto por el Postman collection (`baseUrl` = `http://localhost:3000`).

```javascript
// http/client.js
import axios from "axios";

export const httpClient = axios.create({
  baseURL: "http://localhost:3000",
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});
```

No existen otros headers base documentados. `Authorization` se agrega dinámicamente por request interceptor (sección 3), no aquí.

---

## 2. Módulo de Token Storage

Interfaz de referencia fijada en Context.md 8.2. Estos cuatro nombres son obligatorios y no deben redefinirse en ningún otro Spec.

```javascript
// http/tokenStorage.js

const TOKEN_KEY = "ticketflow_token";

export function saveToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function hasToken() {
  return getToken() !== null;
}
```

| Función | Parámetros | Retorna | Se usa en |
|---|---|---|---|
| `saveToken` | `token: string` | `void` | Login, tras `200` de `POST /auth/login` |
| `getToken` | — | `string \| null` | Request interceptor (sección 3.1) |
| `clearToken` | — | `void` | Logout, y response interceptor en `401` (sección 3.2) |
| `hasToken` | — | `boolean` | Route Guards (fuera del alcance de este documento — consumidor externo) |

**Mecanismo de almacenamiento:** `localStorage`, según Context.md 10 ("Token storage: localStorage para persistencia entre tabs"). El valor guardado es el `token` string devuelto por `POST /auth/login` (formato `tok_<uuid>`, ver sección 5.2).

---

## 3. Interceptors

### 3.1 Request interceptor

Contrato fijado en Context.md 8.3: llama a `getToken()`; si existe, agrega `Authorization: Bearer <token>`.

```javascript
httpClient.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
```

No hay ningún endpoint que requiera un header adicional distinto de `Authorization` y `Content-Type` (ya presente en la configuración base). El Postman collection no documenta ningún otro header custom en ninguno de los 9 endpoints protegidos.

### 3.2 Response interceptor

Comportamiento por status HTTP, fijado en Context.md 7.1 y 8.3:

| Status | Acción | Excepción |
|---|---|---|
| `401` | `clearToken()` + redirigir a `/login` | `POST /auth/login` está excluido — su `401` es `INVALID_CREDENTIALS` (error de negocio, ver sección 6), se propaga sin `clearToken()` ni redirección |
| `403` | Mostrar toast: *"No tienes permiso para realizar esta acción"* | Ninguna |
| `500` | Mostrar toast: *"Ocurrió un error inesperado. Intenta nuevamente."* | Ninguna |
| `402` | No se maneja aquí — se maneja localmente en el componente de payment | N/A |

```javascript
httpClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const { response, config } = error;

    if (!response) {
      // Sin respuesta del servidor (timeout, red caída, etc.)
      // No documentado en el Postman collection — no se asume un tratamiento
      // específico; se propaga para que el llamador decida.
      return Promise.reject(error);
    }

    const isLoginRequest =
      config?.method === "post" && config?.url === "/auth/login";

    if (response.status === 401 && !isLoginRequest) {
      clearToken();
      // El mecanismo concreto de navegación a /login (router push, window.location,
      // etc.) es responsabilidad del código de integración de cada framework —
      // no está fijado en Context.md como parte del cliente HTTP en sí.
      redirectToLogin();
      return Promise.reject(error);
    }

    if (response.status === 403) {
      showToast("No tienes permiso para realizar esta acción");
    }

    if (response.status === 500) {
      showToast("Ocurrió un error inesperado. Intenta nuevamente.");
    }

    // 402 se deja pasar sin manejo global — lo resuelve el componente de payment
    return Promise.reject(error);
  }
);
```

> `redirectToLogin()` y `showToast()` son funciones placeholder: su implementación concreta depende del router y del sistema de notificaciones elegidos por el framework de UI. No están definidas en Context.md como parte del cliente HTTP.

### 3.3 Diagrama de flujo del interceptor

```mermaid
flowchart TD
    A[Request saliente] --> B[Request interceptor: getToken]
    B --> C{token existe?}
    C -->|Sí| D[Agregar Authorization Bearer]
    C -->|No| E[Enviar sin Authorization]
    D --> F[Enviar request]
    E --> F
    F --> G[Backend TicketFlow API]
    G --> H{Status de respuesta}

    H -->|200/201| I[Retornar datos al llamador]

    H -->|401| J{Es POST /auth/login?}
    J -->|Sí| K["Propagar error tal cual
    (INVALID_CREDENTIALS)
    sin clearToken ni redirect"]
    J -->|No| L[clearToken]
    L --> M[Redirigir a /login]

    H -->|403| N["Toast: No tienes permiso
    para realizar esta acción"]

    H -->|500| O["Toast: Ocurrió un error
    inesperado. Intenta nuevamente."]

    H -->|402| P["No manejado globalmente —
    se propaga al componente
    de payment (Paso 4)"]

    H -->|"400/404/409
    (otros)"| Q["Se propaga al componente
    llamador — código de negocio
    en response.data.error (sección 6)"]
```

---

## 4. Idempotency Key — aclaración de mecanismo

Context.md 3.2.1 es explícito: `POST /payment/process` recibe **únicamente** el campo `method` (`"card"` o `"paypal"`). **No existe** un campo `simulated` ni un header de idempotencia en ningún endpoint del Postman collection.

El mecanismo real de idempotencia de este proyecto es el reenvío del `transactionId`:

1. `POST /payment/process` devuelve `transactionId` (formato `txn-######`) cuando el pago es aprobado.
2. Ese mismo `transactionId` se reenvía como parte del body de `POST /bookings`, en `payment.transactionId`.
3. Esa reutilización identifica de forma única el pago ya aprobado que autoriza la creación del booking (Paso 4 del Purchase Flow, Context.md 5.4).

```javascript
// Paso 4 del purchase flow — orden de llamadas encadenadas
const paymentResult = await httpClient.post("/payment/process", {
  method: "card", // o "paypal"
});

// paymentResult.data.transactionId se reenvía tal cual, sin transformarlo
const booking = await httpClient.post("/bookings", {
  eventId,
  seatId,
  contactEmail,
  contactPhone,
  payment: {
    method: "card",
    transactionId: paymentResult.data.transactionId,
  },
  total,
});
```

No se debe implementar ningún header `Idempotency-Key` ni campo `simulated` — hacerlo introduciría un contrato no soportado por el backend.

---

## 5. Endpoints — contrato exacto

Todos los payloads a continuación son copia literal del shape confirmado en `ticketflow-api.postman_collection.json`.

### 5.1 `GET /health` — Público

Sin autenticación. No forma parte del flujo de producto (Context.md no lo menciona), pero está documentado en el Postman collection como liveness probe.

**Response `200`:**
```json
{ "status": "ok" }
```

### 5.2 `POST /auth/login` — Público

**Request body:**
```json
{
  "email": "sofia.hernandez@ticketflow.com",
  "password": "ticket123"
}
```

**Response `200`:**
```json
{
  "token": "tok_550e8400-e29b-41d4-a716-446655440000",
  "user": {
    "id": "usr-001",
    "name": "Sofía",
    "lastname": "Hernández",
    "email": "sofia.hernandez@ticketflow.com",
    "phone": "+525511223344"
  }
}
```

**Response `400`:**
```json
{ "error": "VALIDATION_ERROR", "message": "email and password are required" }
```

**Response `401`:**
```json
{ "error": "INVALID_CREDENTIALS", "message": "Invalid email or password" }
```

> Tras un `200`, el componente de login llama a `saveToken(response.data.token)` (sección 2). No se guarda el objeto `user` en este módulo — su almacenamiento en estado de aplicación es responsabilidad del slice `auth` (Context.md 8.4), fuera del alcance de este documento.

### 5.3 `POST /auth/logout` — Protegido

**Headers:** `Authorization: Bearer <token>` (vía interceptor).

**Request body:** ninguno.

**Response `200`:**
```json
{ "message": "Logged out successfully" }
```

**Response `401`:**
```json
{ "error": "UNAUTHORIZED", "message": "Invalid or missing token" }
```

> Tras un `200`, el componente de logout llama a `clearToken()` (sección 2).

### 5.4 `GET /users/me` — Protegido

**Response `200`:**
```json
{
  "id": "usr-001",
  "name": "Sofía",
  "lastname": "Hernández",
  "email": "sofia.hernandez@ticketflow.com",
  "phone": "+525511223344"
}
```

**Response `401`:**
```json
{ "error": "UNAUTHORIZED", "message": "Invalid or missing token" }
```

### 5.5 `GET /events` — Protegido

Sin query params — el Postman collection confirma que siempre devuelve la lista completa, ordenada por `date` ASC. **No incluye `venueType`** (confirmado también en Context.md 5.4 Paso 1).

**Response `200`:**
```json
{
  "data": [
    {
      "id": "evt-001",
      "venueId": "ven-001",
      "name": "Bad Liebre",
      "date": "2025-02-15",
      "time": "21:00",
      "location": "Ciudad de México, México",
      "imageUrl": "https://raw.githubusercontent.com/alejandrocalderonhernandez/ticket-flow-resources/main/events/bad-liebre.png",
      "basePrice": 150,
      "currency": "USD"
    }
  ]
}
```
> (Se muestra un solo elemento de ejemplo; la respuesta real trae los 20 eventos del seed data.)

**Response `401`:**
```json
{ "error": "UNAUTHORIZED", "message": "Invalid or missing token" }
```

### 5.6 `GET /events/:id/seats` — Protegido

**Path param:** `id` (ej. `evt-001`).

**IMPORTANTE:** `seat.zone` en este endpoint es el **ID de zona** (ej. `zon-001`), no el nombre. Se resuelve cruzando contra `zones[].id`. Zonas ordenadas por `price` DESC; asientos ordenados por `row` ASC, luego `col` ASC.

**Response `200`:**
```json
{
  "eventId": "evt-001",
  "venueType": "arena",
  "zones": [
    { "id": "zon-001", "name": "VIP", "color": "#e94560", "price": 150 },
    { "id": "zon-002", "name": "Premium", "color": "#f0a500", "price": 110 },
    { "id": "zon-003", "name": "General", "color": "#4caf50", "price": 75 }
  ],
  "seats": [
    { "seatId": "sea-001", "row": 1, "col": 1, "zone": "zon-001", "status": "occupied" },
    { "seatId": "sea-002", "row": 1, "col": 2, "zone": "zon-001", "status": "available" }
  ]
}
```
> (`seats` truncado en este ejemplo — la respuesta real trae el total de asientos del venue: 48 para arena, 60 para halfmoon, 80 para flat, según Context.md 5.4 Paso 3.)

`venueType` es uno de: `"arena" | "halfmoon" | "flat"`. `status` de cada asiento es uno de: `"available" | "occupied"`.

**Response `401`:**
```json
{ "error": "UNAUTHORIZED", "message": "Invalid or missing token" }
```

**Response `404`:**
```json
{ "error": "EVENT_NOT_FOUND", "message": "Event not found" }
```

### 5.7 `POST /payment/process` — Protegido

**Request body — único campo permitido:**
```json
{ "method": "card" }
```
`method` es enum: `"card" | "paypal"`. No existe ningún otro campo en el request (ver sección 4 sobre por qué esto es relevante para el patrón de idempotencia).

**Response `200` (90% de los casos):**
```json
{
  "transactionId": "txn-583921",
  "status": "approved",
  "message": "Payment approved. You will receive a confirmation email.",
  "processedAt": "2026-07-04T15:30:00.000Z"
}
```

**Response `400`:**
```json
{ "error": "VALIDATION_ERROR", "message": "method must be card or paypal" }
```

**Response `401`:**
```json
{ "error": "UNAUTHORIZED", "message": "Invalid or missing token" }
```

**Response `402` (10% de los casos, aleatorio):**
```json
{ "error": "PAYMENT_DECLINED", "message": "Your payment was declined. Please try again." }
```

> Manejo de este `402`: local al componente de payment (sección 3.2), no interceptado globalmente — coincide con Context.md 5.4 Paso 4, comportamiento 5.

### 5.8 `POST /bookings` — Protegido

**Request body:**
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

Campos requeridos: `eventId`, `seatId`, `contactEmail`, `contactPhone`, `payment` (objeto `{ method, transactionId }`). Campo opcional: `total` (default `0` si se omite, según el Postman collection).

**Response `201`:**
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

> Nótese: en esta respuesta, `zone` es el **nombre** de zona (`"VIP"`), a diferencia de `seat.zone` en 5.6 que es el ID. `cancelledAt` siempre es `null` en creación. `createdAt` viene en formato datetime de SQLite (`YYYY-MM-DD HH:MM:SS`), no ISO 8601.

**Response `400`:**
```json
{ "error": "VALIDATION_ERROR", "message": "eventId, seatId, contactEmail, contactPhone and payment are required" }
```

**Response `401`:**
```json
{ "error": "UNAUTHORIZED", "message": "Invalid or missing token" }
```

**Response `409`:**
```json
{ "error": "SEAT_UNAVAILABLE", "message": "The selected seat is not available" }
```

### 5.9 `GET /bookings` — Protegido

**Query params (todos opcionales):**

| Param | Tipo | Default | Notas |
|---|---|---|---|
| `page` | number | `1` | — |
| `limit` | number | `10` | Máximo `50` (clamped por el servidor) |
| `status` | string enum | — | `confirmed \| pending \| cancelled` |
| `eventName` | string | — | Match parcial, `LIKE %value%`, case-insensitive |
| `dateFrom` | string `YYYY-MM-DD` | — | Inclusive |
| `dateTo` | string `YYYY-MM-DD` | — | Inclusive |

Solo devuelve bookings del usuario autenticado. Orden: `createdAt DESC`.

**Response `200`:**
```json
{
  "data": [
    {
      "id": "TF-001",
      "status": "confirmed",
      "total": 150,
      "currency": "USD",
      "contactEmail": "sofia.hernandez@ticketflow.com",
      "paymentMethod": "card",
      "transactionId": "txn-483920",
      "createdAt": "2026-07-04 08:30:00",
      "cancelledAt": null,
      "eventId": "evt-001",
      "eventName": "Bad Liebre",
      "eventDate": "2025-02-15",
      "eventTime": "21:00",
      "location": "Ciudad de México, México",
      "seatId": "sea-001",
      "row": 1,
      "col": 1,
      "zone": "VIP"
    }
  ],
  "pagination": { "page": 1, "limit": 10, "total": 2, "totalPages": 1 }
}
```

> `cancelledAt` aquí es formato SQLite datetime (`YYYY-MM-DD HH:MM:SS`) o `null` — **distinto** del formato ISO 8601 que devuelve `PATCH /bookings/:id/cancel` (5.10). No unificar ambos formatos al parsear.

**Response `200` — sin resultados:**
```json
{ "data": [], "pagination": { "page": 1, "limit": 10, "total": 0, "totalPages": 0 } }
```

**Response `401`:**
```json
{ "error": "UNAUTHORIZED", "message": "Invalid or missing token" }
```

### 5.10 `PATCH /bookings/:id/cancel` — Protegido

**Path param:** `id` (formato `TF-XXXXXX`, debe pertenecer al usuario autenticado).

**Request body:** ninguno.

**Response `200`:**
```json
{ "id": "TF-001", "status": "cancelled", "cancelledAt": "2026-07-04T16:00:00.000Z" }
```

> `cancelledAt` aquí es ISO 8601 (`new Date().toISOString()`), no el formato SQLite de 5.9.

**Response `401`:**
```json
{ "error": "UNAUTHORIZED", "message": "Invalid or missing token" }
```

**Response `404`:**
```json
{ "error": "BOOKING_NOT_FOUND", "message": "Booking not found" }
```

**Response `409`:**
```json
{ "error": "INVALID_TRANSITION", "message": "This booking cannot be cancelled in its current state" }
```

> No hay idempotencia en esta operación: cancelar dos veces el mismo booking devuelve `409`, no `200` (confirmado explícitamente en la descripción del endpoint en el Postman collection).

---

## 6. Códigos de error — manejo por componente vs. manejo global

Shape genérico de error (todos los endpoints, confirmado en el Postman collection):
```json
{ "error": "ERROR_CODE", "message": "Human readable description" }
```

Según Context.md 3.2.1, se dividen en dos grupos:

### 6.1 Errores de negocio — requieren mensaje específico en el componente

| Código | Status | Endpoint | Contexto |
|---|---|---|---|
| `INVALID_CREDENTIALS` | 401 | `POST /auth/login` | Email o password incorrectos — excepción al interceptor 401 (sección 3.2) |
| `EVENT_NOT_FOUND` | 404 | `GET /events/:id/seats` | Evento inexistente |
| `SEAT_UNAVAILABLE` | 409 | `POST /bookings` | Asiento ya ocupado |
| `BOOKING_NOT_FOUND` | 404 | `PATCH /bookings/:id/cancel` | Booking inexistente o de otro usuario |
| `INVALID_TRANSITION` | 409 | `PATCH /bookings/:id/cancel` | Booking ya cancelado |
| `PAYMENT_DECLINED` | 402 | `POST /payment/process` | 10% de rechazo simulado |

Estos códigos se leen desde `error.response.data.error` en el componente correspondiente — el interceptor global no los intercepta (excepto el caso de `401`/login descrito en 3.2).

### 6.2 Errores de validación e infraestructura — cubiertos por el manejo genérico de status (7.1 / sección 3.2)

| Código | Status | Contexto |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Body con campos inválidos o faltantes |
| `UNAUTHORIZED` | 401 | Request protegido sin token válido |
| `USER_NOT_FOUND` | 404 | Usuario inexistente |
| `NOT_FOUND` | 404 | Recurso genérico no encontrado |
| `INTERNAL_SERVER_ERROR` | 500 | Error no controlado del backend |

> Ningún Spec debe inventar códigos de error fuera de estas dos tablas. Si un caso de error no observado en el Postman collection surge durante la implementación, se señala como pendiente de confirmar, no se documenta como si existiera.

---

## 7. Resumen de endpoints

| Método | Endpoint | Auth | Body/Query | Éxito | Errores documentados |
|---|---|---|---|---|---|
| GET | `/health` | Público | — | 200 | — |
| POST | `/auth/login` | Público | `{email, password}` | 200 | 400, 401 |
| POST | `/auth/logout` | Bearer | — | 200 | 401 |
| GET | `/users/me` | Bearer | — | 200 | 401 |
| GET | `/events` | Bearer | — | 200 | 401 |
| GET | `/events/:id/seats` | Bearer | path `id` | 200 | 401, 404 |
| POST | `/payment/process` | Bearer | `{method}` | 200 | 400, 401, 402 |
| POST | `/bookings` | Bearer | `{eventId, seatId, contactEmail, contactPhone, payment, total?}` | 201 | 400, 401, 409 |
| GET | `/bookings` | Bearer | `page, limit, status?, eventName?, dateFrom?, dateTo?` | 200 | 401 |
| PATCH | `/bookings/:id/cancel` | Bearer | path `id` | 200 | 401, 404, 409 |

---

## 8. Pendientes de confirmar

- El comportamiento del cliente HTTP ante errores de red sin respuesta (timeout, servidor caído) no está documentado en el Postman collection ni en Context.md — no se asume ningún toast o redirección específica para este caso (ver comentario en sección 3.2).
- El mecanismo concreto de redirección a `/login` (router de React, Angular o Vue) queda fuera del alcance de este documento agnóstico de framework — se resuelve en la traducción a cada stack.
