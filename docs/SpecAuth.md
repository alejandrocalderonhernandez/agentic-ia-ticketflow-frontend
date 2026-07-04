# SpecAuth — Flujo de Autenticación de TicketFlow

> **Regla de dependencia (Context.md 7.3 — unidireccional, sin excepciones):** Autenticación → depende de → Cliente HTTP. Nunca al revés.
>
> Este documento **consume, no redefine** el módulo de Token Storage (Context.md 8.2) ni los interceptors (Context.md 8.3), ambos ya definidos por completo en `SpecHttp.md`. Aquí solo se indica **cómo y cuándo** login y logout invocan esas funciones ya existentes: `saveToken`, `getToken`, `clearToken`, `hasToken`. Ningún nombre, campo o comportamiento del cliente HTTP se vuelve a especificar en este documento.
>
> Fuente del contrato de datos: `ticketflow-api.postman_collection.json` (ver Context.md 3.2.1). Todo payload y código de error citado aquí proviene literalmente de ese archivo.
>
> Documento agnóstico de framework de UI — no usa sintaxis de React, Angular ni Vue.

---

## 1. Pantalla de Login (`/login`)

Fuente: Context.md 5.2.

**Elementos:**
- Logo de TicketFlow centrado en la parte superior
- Input de email
- Input de password con toggle para mostrar/ocultar
- Botón primario: **Sign in**
- Divisor
- Botón secundario: **Create account** — deshabilitado, badge `// TODO` (funcionalidad futura, Context.md 9 — `POST /auth/register` no existe en el backend)
- Link: **Forgot your password?** — deshabilitado, badge `// TODO` (funcionalidad futura, Context.md 9 — no existe en el backend)

**Validación de campos (previa al submit):**
- Email y password son obligatorios
- Si al hacer submit algún campo está vacío, se muestra el error de validación **localmente en el formulario**, sin llamar a `POST /auth/login`

---

## 2. Flujo de Login

### 2.1 Secuencia

1. El usuario completa email y password, y hace submit.
2. Validación local de campos obligatorios (sección 1). Si falla, no se realiza ninguna llamada HTTP.
3. Si la validación local pasa, se llama a `POST /auth/login` con el body:
   ```json
   { "email": "sofia.hernandez@ticketflow.com", "password": "ticket123" }
   ```
4. **En éxito (`200`):**
   - Response:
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
   - El componente de login llama a `saveToken(response.data.token)` — la función de referencia definida en el módulo de Token Storage (Context.md 8.2 / `SpecHttp.md` sección 2). El login no implementa su propio almacenamiento ni decide el mecanismo de persistencia; solo invoca la función ya existente.
   - El objeto `user` se pone a disposición del slice `auth` (Context.md 8.4) para su uso en el sidebar de Home (Context.md 5.3) — el mecanismo concreto de esa entrega de estado es responsabilidad del Spec de estado, no de este documento.
   - Redirección a `/home`.
5. **En error de credenciales (`401` — `INVALID_CREDENTIALS`):**
   - Response:
     ```json
     { "error": "INVALID_CREDENTIALS", "message": "Invalid email or password" }
     ```
   - Este `401` es la **excepción nombrada y cerrada** del response interceptor (Context.md 8.3): `POST /auth/login` no dispara `clearToken()` ni redirección global. El error se propaga tal cual hasta el componente de login.
   - El componente de login muestra el mensaje inline: *"Email o password inválidos"* (Context.md 5.2).
6. **En error de validación de servidor (`400` — `VALIDATION_ERROR`)** — caso defensivo, ya que la validación local (paso 2) debería prevenirlo en el uso normal:
   - Response:
     ```json
     { "error": "VALIDATION_ERROR", "message": "email and password are required" }
     ```
   - Este status no tiene una regla de interceptor global definida en Context.md 7.1 (que solo cubre `401`, `403`, `500`, y `402` de forma local en payment). Al no existir una regla global para `400`, el componente de login lo maneja localmente, igual que el `401` de credenciales inválidas.

### 2.2 Qué NO hace el flujo de login

- No implementa la lógica de adjuntar el header `Authorization` — eso es responsabilidad exclusiva del request interceptor (Context.md 8.3 / `SpecHttp.md` sección 3.1), y `POST /auth/login` es público (no requiere token).
- No define ni modifica el módulo de Token Storage — solo lo consume vía `saveToken`.
- No implementa `Create account` ni `Forgot your password` — ambos son funcionalidad futura fuera de alcance (Context.md 9), sin endpoint en el backend.

---

## 3. Flujo de Logout

Fuente: Context.md 5.3.

### 3.1 Secuencia

1. El usuario hace click en **Logout** (sección inferior del sidebar de Home).
2. Se llama a `POST /auth/logout` con el header `Authorization: Bearer <token>` — adjuntado automáticamente por el request interceptor (Context.md 8.3), no por el componente de logout.
3. **En éxito (`200`):**
   ```json
   { "message": "Logged out successfully" }
   ```
   - El componente de logout llama a `clearToken()` — la función de referencia del módulo de Token Storage (Context.md 8.2 / `SpecHttp.md` sección 2).
   - Redirección a `/login`.
4. **En error (`401` — `UNAUTHORIZED`):**
   ```json
   { "error": "UNAUTHORIZED", "message": "Invalid or missing token" }
   ```
   - Este caso ya es cubierto por la regla general del response interceptor (Context.md 8.3): en cualquier `401` que no sea de `POST /auth/login`, el interceptor global llama a `clearToken()` y redirige a `/login` por sí mismo. El componente de logout no necesita un manejo adicional para este caso — el resultado final (token limpio, usuario en `/login`) es el mismo que en el flujo de éxito.

### 3.2 Qué NO hace el flujo de logout

- No decide si el token existe o es válido antes de llamar al endpoint — esa verificación (`hasToken()`) es responsabilidad de los Route Guards (Context.md 8.5), no de este flujo.
- No redefine el comportamiento del interceptor de `401` — solo se beneficia de él en el caso de error del paso 3.1.4.

---

## 4. State Machine de Autenticación

Fuente: Context.md 6.1 — sin modificaciones.

```
[unauthenticated]
      ↓ POST /auth/login (success)
[authenticated]
      ↓ POST /auth/logout
[unauthenticated]
```

Esta state machine gobierna únicamente las transiciones explícitas de login/logout. La transición implícita `[authenticated] → [unauthenticated]` disparada por un `401` en cualquier otro endpoint (vía el response interceptor) produce el mismo estado final (`unauthenticated`), pero no es una transición de este flujo — es un efecto del cliente HTTP (Context.md 7.1 / 8.3), documentado en `SpecHttp.md`.

---

## 5. Diagrama Mermaid — Flujo de autenticación

```mermaid
sequenceDiagram
    participant U as Usuario
    participant Login as Pantalla /login
    participant TS as Token Storage (8.2)
    participant HTTP as Cliente HTTP + Interceptors (8.3)
    participant API as Backend TicketFlow
    participant Home as Pantalla /home

    U->>Login: Completa email + password, submit
    Login->>Login: Validación local de campos obligatorios

    alt Campos vacíos
        Login-->>U: Error de validación inline (sin llamada HTTP)
    else Campos completos
        Login->>HTTP: POST /auth/login { email, password }
        HTTP->>API: Request (público, sin Authorization)

        alt 200 OK
            API-->>HTTP: { token, user }
            HTTP-->>Login: Respuesta 200
            Login->>TS: saveToken(token)
            Login->>Home: redirect a /home
        else 401 INVALID_CREDENTIALS
            API-->>HTTP: 401 { error: INVALID_CREDENTIALS }
            Note over HTTP: Excepción nombrada (8.3):<br/>NO clearToken(), NO redirect
            HTTP-->>Login: Error propagado tal cual
            Login-->>U: "Email o password inválidos"
        else 400 VALIDATION_ERROR
            API-->>HTTP: 400 { error: VALIDATION_ERROR }
            Note over HTTP: Sin regla global para 400 (7.1)
            HTTP-->>Login: Error propagado
            Login-->>U: Error de validación de servidor
        end
    end

    U->>Home: Click en Logout
    Home->>HTTP: POST /auth/logout (Authorization: Bearer token)
    HTTP->>API: Request con header adjuntado por request interceptor

    alt 200 OK
        API-->>HTTP: { message: "Logged out successfully" }
        HTTP-->>Home: Respuesta 200
        Home->>TS: clearToken()
        Home->>Login: redirect a /login
    else 401 UNAUTHORIZED
        API-->>HTTP: 401 { error: UNAUTHORIZED }
        Note over HTTP: Regla general del interceptor (8.3):<br/>clearToken() + redirect automático
        HTTP->>TS: clearToken()
        HTTP->>Login: redirect a /login
    end
```

---

## 6. Resumen de invocaciones al módulo de Token Storage

| Evento | Función invocada | Quién la invoca |
|---|---|---|
| `POST /auth/login` responde `200` | `saveToken(token)` | Componente de login |
| `POST /auth/logout` responde `200` | `clearToken()` | Componente de logout |
| Cualquier `401` distinto de `POST /auth/login` | `clearToken()` | Response interceptor (automático, Context.md 8.3) |

Ninguna de estas invocaciones redefine la firma ni el comportamiento interno de `saveToken`, `getToken` o `clearToken` — los tres están fijados exclusivamente en Context.md 8.2 y traducidos en `SpecHttp.md`.

---

## 7. Pendientes de confirmar

- El objeto `user` recibido en `POST /auth/login` (`id`, `name`, `lastname`, `email`, `phone`) debe persistirse en el slice `auth` (Context.md 8.4) para su uso en el sidebar de Home — el mecanismo exacto de esa persistencia (dispatch, estado global, etc.) no está definido en Context.md ni en este documento y corresponde al Spec de estado, no al de autenticación.
- Context.md no especifica si, además del mensaje inline *"Email o password inválidos"*, debe limpiarse el campo de password tras un `401` — no se documenta ese comportamiento, así que no se asume.
