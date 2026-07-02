# SpecAuth.md — Especificación del flujo de autenticación de TicketFlow

> Basado en `Context.md` (PRD TicketFlow v1.0.0), secciones 5.2 (Login), 5.3 (Home/Logout), 6.1 (Authentication State), 7.1 (Interceptors) y 9 (Non-Functional Requirements — Token storage).
> Documento agnóstico de framework — aplica igual a React, Angular o Vue (sección 3.3 del PRD). Todo el código se expresa en JS plano.

---

## 1. Principio de diseño: Separation of Concerns

La capa de autenticación se divide en **cuatro responsabilidades independientes**, cada una en su propio módulo, para que ninguna capa conozca los detalles internas de las otras:

| Módulo | Responsabilidad única | No debe hacer |
|---|---|---|
| `authService` | Llamar a `/auth/login` y `/auth/logout`, orquestar el flujo de negocio | No sabe cómo se persiste el token ni cómo se redirige |
| `tokenStorage` | Persistir, leer y borrar el token | No sabe nada de HTTP ni de rutas |
| `httpClient` (interceptors) | Adjuntar el token a cada request y reaccionar a `401` | No sabe cómo se obtuvo el token, solo lo lee de `tokenStorage` |
| `routeGuard` / capa de navegación | Decidir si una ruta requiere sesión y redirigir a `/login` | No sabe cómo se autenticó el usuario |

Esta separación es la que permite que la sección 7.1 del PRD ("Global 401 handling") funcione sin acoplar el interceptor HTTP a la lógica de negocio del login.

---

## 2. Flujo de Login (PRD 5.2)

**Pantalla:** `/login`

**Elementos relevantes:**
- Input de email
- Input de password (con toggle mostrar/ocultar)
- Botón primario **Sign in**
- **Create account** y **Forgot your password?** — deshabilitados, `// TODO` (fuera de alcance, PRD 8)

**Reglas de negocio (PRD 5.2):**
- Los campos son obligatorios — mostrar error de validación si están vacíos al enviar.
- On submit → `POST /auth/login`.
- On success → guardar token → redirigir a `/home`.
- On error → mostrar error inline: *"Invalid email or password"*.

### 2.1 `authService.login` (pseudocódigo, sin framework)
```js
// services/authService.js
import httpClient from '../http/client';
import { saveToken } from './tokenStorage';

export async function login(email, password) {
  if (!email || !password) {
    throw new AuthValidationError('Invalid email or password');
  }

  const response = await httpClient.post('/auth/login', { email, password });

  // authService solo orquesta: delega la persistencia a tokenStorage
  saveToken(response.data.token);

  return response.data; // incluye token y, si el backend lo devuelve, datos del usuario
}
```

> Nota: el PRD no especifica el esquema exacto de la respuesta de `/auth/login` más allá de "receive token" (sección 3.2). Se asume que `response.data.token` contiene el token; debe confirmarse contra `http://localhost:3000/api-docs`.

---

## 3. Token Storage Strategy (PRD 9)

**Requisito literal del PRD (sección 9, Non-Functional Requirements):**
> "Token storage: localStorage for persistence across tabs (acceptable for a course project)."

### 3.1 Módulo dedicado `tokenStorage`
Aislar todo acceso a `localStorage` en un único módulo evita que el resto de la app dependa directamente del mecanismo de persistencia (Separation of Concerns):

```js
// services/tokenStorage.js
const TOKEN_KEY = 'tf_token';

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
  return Boolean(getToken());
}
```

### 3.2 Justificación
- **Persistencia entre pestañas:** `localStorage` (a diferencia de `sessionStorage`) sobrevive al cerrar/reabrir pestañas, cumpliendo el requisito de PRD 9.
- **Token opaco, en memoria en el backend:** el PRD (3.1) indica que el token es opaco y vive en memoria del lado del servidor — el frontend no lo decodifica, solo lo almacena y reenvía.
- Este documento no introduce alternativas (cookies httpOnly, memoria de aplicación, etc.) porque el PRD ya fija `localStorage` como decisión de producto, no como algo abierto a interpretación.

---

## 4. Flujo de Logout (PRD 5.3)

**Ubicación:** botón **Logout** en el sidebar de `/home`.

**Reglas de negocio (PRD 5.3):**
- Logout → `POST /auth/logout` → limpiar token → redirigir a `/login`.

```js
// services/authService.js
import httpClient from '../http/client';
import { clearToken } from './tokenStorage';

export async function logout() {
  try {
    await httpClient.post('/auth/logout');
  } finally {
    // Limpiar el token localmente incluso si la llamada falla,
    // para no dejar al usuario atrapado en un estado inconsistente.
    clearToken();
  }
}
```

> El PRD no especifica el comportamiento exacto si `/auth/logout` falla (por ejemplo, red caída). La decisión de limpiar el token igualmente es una recomendación de robustez, no un requisito explícito de Context.md — debe validarse con el equipo de producto si se desea otro comportamiento.

---

## 5. Request Interceptor (PRD 7.1)

**Regla literal del PRD:**
> "Attach `Authorization: Bearer <token>` to every protected request. Read token from storage (localStorage or memory)."

Este interceptor vive en la capa `httpClient`, **no** en `authService` ni en `tokenStorage` — solo *lee* el token, nunca decide cómo se obtuvo:

```js
// http/client.js
import axios from 'axios';
import { getToken } from '../services/tokenStorage';

const httpClient = axios.create({
  baseURL: 'http://localhost:3000',
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

httpClient.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default httpClient;
```

> Nota: `POST /auth/login` es el único endpoint público (PRD 3.2). Adjuntar el header `Authorization` en esa llamada es inofensivo (no habrá token aún), pero si se desea evitarlo explícitamente, puede excluirse por `config.url`.

---

## 6. Redirect global en 401 (PRD 7.1)

**Regla literal del PRD:**
> "On `401` → clear token → redirect to `/login`."

Este es el punto donde la **Separation of Concerns** es más crítica: el interceptor de respuesta no debe importar un router específico de framework (para mantener el documento agnóstico), sino delegar la navegación a una función inyectada desde la capa de enrutamiento de la aplicación.

```js
// http/client.js (continuación)
import { clearToken } from '../services/tokenStorage';

// Función de navegación inyectada por la capa de routing de la app
// (en React/Angular/Vue cada uno la implementa con su propio mecanismo,
// pero la interfaz que expone hacia el interceptor es la misma).
let navigateToLogin = () => {
  window.location.href = '/login';
};

export function setNavigateToLogin(fn) {
  navigateToLogin = fn;
}

httpClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;

    if (status === 401) {
      clearToken();
      navigateToLogin();
    }

    // Otros códigos (403, 500, 402) se documentan en SpecHttp.md
    // y no son responsabilidad de este documento.

    return Promise.reject(error);
  }
);
```

### 6.1 Route Guard complementario (protección de rutas)
El PRD (5.3, "What it teaches") menciona explícitamente **"Route guards (redirect to login if no token)"** como parte de lo que enseña la pantalla Home. Esto es distinto del interceptor 401 (que reacciona a una sesión expirada durante el uso) — el route guard actúa **antes** de renderizar una pantalla protegida:

```js
// routing/routeGuard.js
import { hasToken } from '../services/tokenStorage';

export function canActivate() {
  return hasToken();
  // Si es false, la capa de routing de cada framework
  // debe redirigir a /login sin necesidad de disparar ninguna request.
}
```

---

## 7. Máquina de estados de autenticación (PRD 6.1)

```
[unauthenticated]
      ↓ POST /auth/login (success)
[authenticated]
      ↓ POST /auth/logout
[unauthenticated]
```

A esto se añade, como consecuencia de la sección 7.1, una transición adicional no dibujada explícitamente en el diagrama de estados del PRD 6.1 pero descrita en el texto: `[authenticated] → [unauthenticated]` también ocurre ante cualquier respuesta `401` (expiración de sesión), no solo ante un logout explícito.

---

## 8. Diagrama Mermaid — Flujo de autenticación

```mermaid
sequenceDiagram
    participant User as Usuario
    participant Login as Screen /login
    participant Auth as authService
    participant Store as tokenStorage (localStorage)
    participant Http as httpClient (interceptors)
    participant API as Backend (localhost:3000)
    participant Guard as routeGuard
    participant Home as Screen /home (protegida)

    User->>Login: Ingresa email + password
    Login->>Login: Validar campos requeridos
    alt campos vacíos
        Login-->>User: Error de validación
    else campos válidos
        Login->>Auth: login(email, password)
        Auth->>API: POST /auth/login
        alt credenciales inválidas
            API-->>Auth: Error
            Auth-->>Login: "Invalid email or password"
            Login-->>User: Mostrar error inline
        else credenciales válidas
            API-->>Auth: 200 + token
            Auth->>Store: saveToken(token)
            Auth-->>Login: éxito
            Login->>Home: redirigir a /home
        end
    end

    Note over Guard,Home: En cada navegación a ruta protegida
    Home->>Guard: canActivate()
    Guard->>Store: hasToken()
    alt sin token
        Guard-->>Login: redirigir a /login
    else con token
        Guard-->>Home: permitir render
        Home->>Http: GET /users/me (ej.)
        Http->>Store: getToken()
        Http->>API: Request + Authorization: Bearer token
        alt token expirado (401)
            API-->>Http: 401
            Http->>Store: clearToken()
            Http-->>Login: redirigir a /login
        else token válido
            API-->>Http: 200 + datos
            Http-->>Home: Respuesta exitosa
        end
    end

    User->>Home: Click "Logout"
    Home->>Auth: logout()
    Auth->>API: POST /auth/logout
    Auth->>Store: clearToken()
    Auth-->>Login: redirigir a /login
```

---

## 9. Resumen de trazabilidad con Context.md

| Sección de este documento | Fuente en Context.md |
|---|---|
| Flujo de Login | 5.2 |
| Token Storage Strategy (localStorage) | 9 |
| Flujo de Logout | 5.3, 3.2 |
| Request Interceptor (Authorization header) | 7.1 |
| Redirect global en 401 | 7.1 |
| Route Guard | 5.3 ("What it teaches") |
| Máquina de estados de autenticación | 6.1 |
| Separation of Concerns (división en módulos) | Elaboración propia a partir de 7.1 y 5.3 — el PRD no define nombres de módulos ni arquitectura interna, solo el comportamiento observable |

> ⚠️ **Aclaración de fidelidad:** Context.md no especifica la estructura interna de carpetas/módulos ni nombres de funciones — estos son una propuesta de organización (Separation of Concerns) para cumplir los comportamientos que el PRD sí exige explícitamente. El comportamiento (qué se llama, cuándo, y qué reglas de negocio aplican) proviene íntegramente del PRD; la forma de organizarlo en módulos es una decisión de arquitectura razonable, no un requisito documentado.
