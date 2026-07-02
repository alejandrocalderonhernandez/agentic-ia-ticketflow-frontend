# SpecProject.md — TicketFlow Frontend (React)

## 1. Principios de arquitectura

- **Separation of Concerns (SoC):** cada capa tiene una única responsabilidad — UI, estado, acceso a datos, validación y reglas de negocio no se mezclan en el mismo archivo.
- **Feature-based, no type-based:** el código se organiza por dominio funcional (auth, events, seats, payment, bookings), no por tipo técnico (todos los hooks juntos, todos los componentes juntos).
- **Validación en el borde (edge validation):** todo dato que entra desde la API o desde un formulario se valida con Zod antes de tocar la UI o el estado.
- **Cliente HTTP único y centralizado:** un solo módulo de Axios con interceptores, según §7.1 del PRD (token attach, manejo global de 401/403/500).
- **Componentes "tontos" vs. contenedores:** los componentes de presentación no conocen Axios, Zod ni reglas de negocio; reciben props y emiten eventos.

---

## 2. Estructura de carpetas

```
ticketflow-frontend/
├── public/
│   └── assets/
│       └── logo.png
│
├── src/
│   ├── app/                          # Bootstrap y configuración global
│   │   ├── App.jsx
│   │   ├── AppRouter.jsx             # Definición de rutas (/login, /home, /buy, /bookings)
│   │   └── providers/                # Context providers globales (Auth, Toast)
│   │
│   ├── api/                          # Capa de acceso a datos (HTTP)
│   │   ├── httpClient.js             # Instancia Axios + interceptores (§7.1 PRD)
│   │   ├── endpoints/
│   │   │   ├── authApi.js            # /auth/login, /auth/logout
│   │   │   ├── usersApi.js           # /users/me
│   │   │   ├── eventsApi.js          # /events, /events/:id/seats
│   │   │   ├── paymentApi.js         # /payment/process
│   │   │   └── bookingsApi.js        # /bookings, /bookings/:id/cancel
│   │   └── httpErrors.js             # Normalización de errores HTTP
│   │
│   ├── schemas/                      # Contratos de datos (Zod)
│   │   ├── auth.schema.js
│   │   ├── user.schema.js
│   │   ├── event.schema.js
│   │   ├── seat.schema.js
│   │   ├── payment.schema.js
│   │   └── booking.schema.js
│   │
│   ├── features/                     # Dominios funcionales (alineados a pantallas del PRD)
│   │   ├── auth/
│   │   │   ├── components/           # LoginForm, etc.
│   │   │   ├── hooks/                # useLogin, useAuthGuard
│   │   │   └── authSlice.js          # Estado de autenticación
│   │   │
│   │   ├── home/
│   │   │   └── components/           # Sidebar, NavItem, UserPanel
│   │   │
│   │   ├── purchase/                 # Flujo /buy (5 pasos del PRD §5.4)
│   │   │   ├── components/
│   │   │   │   ├── EventSelector/        # Step 1
│   │   │   │   ├── ContactDetailsForm/   # Step 2
│   │   │   │   ├── SeatMap/              # Step 3
│   │   │   │   │   ├── layouts/
│   │   │   │   │   │   ├── ArenaLayout.jsx
│   │   │   │   │   │   ├── HalfmoonLayout.jsx
│   │   │   │   │   │   └── FlatLayout.jsx
│   │   │   │   │   └── ZoneLegend.jsx
│   │   │   │   ├── PaymentForm/          # Step 4
│   │   │   │   └── ConfirmationSummary/  # Step 5
│   │   │   ├── hooks/                # useEvents, useSeatMap, usePayment
│   │   │   └── purchaseSlice.js      # Estado del stepper (cross-step)
│   │   │
│   │   └── bookings/
│   │       ├── components/           # BookingsTable, FilterBar, CancelModal, Pagination
│   │       ├── hooks/                # useBookings, useCancelBooking
│   │       └── bookingsSlice.js
│   │
│   ├── shared/                       # Reutilizable entre features
│   │   ├── components/                # Button, Input, Badge, Modal, Toast, Spinner
│   │   ├── hooks/                     # useDebounce, useQueryParams
│   │   └── layout/                    # AppShell, ProtectedRoute
│   │
│   ├── styles/
│   │   ├── tokens.css                 # Variables del design system (Nord palette, PRD §2.2)
│   │   └── global.css
│   │
│   └── config/
│       ├── env.js                     # Variables de entorno (baseURL, timeout)
│       └── constants.js               # Enums: BOOKING_STATUS, SEAT_STATUS, VENUE_TYPE
│
├── .env.example
├── .eslintrc.cjs
├── .prettierrc
├── vite.config.js
└── package.json
```

---

## 3. Justificación de capas (SoC)

| Capa | Responsabilidad | No debe contener |
|---|---|---|
| `api/` | Llamadas HTTP puras, interceptores, normalización de errores | Lógica de UI, validación de negocio |
| `schemas/` | Definir y validar la forma de los datos (Zod) | Llamadas HTTP, JSX |
| `features/*/hooks` | Orquestar: llamar API → validar con Zod → exponer estado | JSX, estilos |
| `features/*/components` | Renderizar UI a partir de props/estado | Llamadas directas a Axios |
| `shared/components` | UI genérica y agnóstica de dominio | Conocimiento de endpoints o schemas específicos |

---

## 4. Dependencias

### 4.1 Producción

| Paquete | Propósito |
|---|---|
| `react`, `react-dom` | Librería base |
| `react-router-dom` | Enrutamiento (`/login`, `/home`, `/buy`, `/bookings`) |
| `axios` | Cliente HTTP (interceptores §7.1 PRD) |
| `zod` | Validación de schemas (respuestas API y formularios) |
| `react-hook-form` | Manejo de formularios (login, detalles, pago) |
| `@hookform/resolvers` | Puente entre `react-hook-form` y `zod` |

> Nota sobre estado global: el PRD no especifica gestor de estado. Dado el alcance (4 pantallas, sin estado complejo cross-feature más allá de auth y el stepper de compra), **Context API + hooks locales es suficiente**; no se justifica Redux/Zustand salvo que el equipo lo prefiera por convención propia.

### 4.2 Desarrollo

| Paquete | Propósito |
|---|---|
| `vite` | Build tool y dev server |
| `eslint` + `eslint-plugin-react` | Linting |
| `prettier` | Formateo de código |
| `vitest` + `@testing-library/react` | Testing unitario/componentes |

---

## 5. Convenciones de nombrado

| Elemento | Convención | Ejemplo |
|---|---|---|
| Componentes (archivo y export) | `PascalCase` | `SeatMap.jsx`, `BookingsTable.jsx` |
| Carpetas de componente complejo | `PascalCase/` con `index.jsx` interno | `PaymentForm/index.jsx` |
| Hooks | `camelCase` con prefijo `use` | `useBookings.js`, `useSeatMap.js` |
| Schemas Zod | `camelCase` + sufijo `.schema.js` | `booking.schema.js` |
| Endpoints API | `camelCase` + sufijo `Api.js` | `bookingsApi.js` |
| Slices de estado (Context) | `camelCase` + sufijo `Slice.js` | `purchaseSlice.js` |
| Constantes / enums | `UPPER_SNAKE_CASE` | `BOOKING_STATUS.CONFIRMED` |
| CSS variables | `kebab-case` (heredado del PRD §2.2) | `--color-aurora-orange` |
| Variables de entorno | `UPPER_SNAKE_CASE` con prefijo `VITE_` | `VITE_API_BASE_URL` |

---

## 6. Scripts (`package.json`)

| Script | Comando | Propósito |
|---|---|---|
| `dev` | `vite` | Servidor de desarrollo |
| `build` | `vite build` | Build de producción |
| `preview` | `vite preview` | Previsualizar build |
| `lint` | `eslint src --ext .js,.jsx` | Linting |
| `format` | `prettier --write src` | Formateo |
| `test` | `vitest run` | Tests una sola corrida |
| `test:watch` | `vitest` | Tests en modo watch |

---

## 7. Diagramas

### 7.1 Flujo de datos por capa (SoC)

```mermaid
flowchart LR
    UI["Componente UI<br/>(features/*/components)"]
    Hook["Hook de feature<br/>(features/*/hooks)"]
    Schema["Validación<br/>(schemas/*.schema.js)"]
    API["Cliente API<br/>(api/endpoints/*)"]
    HTTP["httpClient.js<br/>(Axios + interceptores)"]
    Backend["Backend Mock REST<br/>(Express + SQLite)"]

    UI -->|eventos de usuario| Hook
    Hook -->|llama| API
    API -->|usa| HTTP
    HTTP -->|request| Backend
    Backend -->|response| HTTP
    HTTP -->|raw data| API
    API -->|raw data| Schema
    Schema -->|datos validados / error| Hook
    Hook -->|estado| UI
```

### 7.2 Estructura de features mapeada a pantallas del PRD

```mermaid
graph TD
    subgraph Pantallas PRD
        L["/login"]
        H["/home"]
        B["/buy"]
        K["/bookings"]
    end

    subgraph Features
        FAuth["features/auth"]
        FHome["features/home"]
        FPurchase["features/purchase"]
        FBookings["features/bookings"]
    end

    L --> FAuth
    H --> FHome
    B --> FPurchase
    K --> FBookings

    FPurchase --> S1["EventSelector"]
    FPurchase --> S2["ContactDetailsForm"]
    FPurchase --> S3["SeatMap"]
    FPurchase --> S4["PaymentForm"]
    FPurchase --> S5["ConfirmationSummary"]
```

### 7.3 Interceptores HTTP (PRD §7.1)

```mermaid
sequenceDiagram
    participant Comp as Componente/Hook
    participant Http as httpClient.js
    participant API as Backend

    Comp->>Http: request (sin token manual)
    Http->>Http: Request Interceptor: adjunta Bearer Token
    Http->>API: request con Authorization header
    API-->>Http: response
    alt status 401
        Http->>Http: limpia token, redirige a /login
    else status 403
        Http->>Http: toast "Sin permiso"
    else status 500
        Http->>Http: toast "Error inesperado"
    else status 402 (pago)
        Http-->>Comp: error propagado (manejo local en PaymentForm)
    else success
        Http-->>Comp: response.data
    end
```

---

## 8. Alcance y exclusiones

Conforme a la sección **10. Out of Scope** del PRD, esta arquitectura **no** contempla: SSR, PWA, i18n, registro de usuarios, ni backend propio. La estructura está diseñada exclusivamente como cliente consumidor del mock API descrito en `Context.md` §3.
