# SpecLayout — Layout, Navegación y Rutas de TicketFlow

> **Fuente:** Context.md 5.3 (Home / Sidebar), 8.5 (Tabla de Rutas y Guards), 3.4 (Breakpoints responsive). El guard de rutas **consume, no redefine**, `hasToken()` — la función de referencia fijada en Context.md 8.2 y ya traducida en `SpecHttp.md` (módulo de Token Storage). Este documento no vuelve a definir esa función.
>
> **Decisión aclarada explícitamente en esta conversación (no documentada en Context.md):** Context.md 5.3 solo especifica *"Sidebar fijo (desktop) / navegación inferior (mobile)"*, sin mencionar el breakpoint Tablet (768px–1024px, definido en 3.4). Se preguntó y se confirmó: **Tablet usa navegación inferior, igual que Mobile — el corte a sidebar ocurre únicamente en Desktop (>1024px)**. Esta decisión se aplica en la sección 3 y se marca como tal (aclaración del usuario, no inferencia de Context.md).
>
> Documento agnóstico de framework de UI — no usa sintaxis de React, Angular ni Vue.

---

## 1. Separation of Concerns

El layout de TicketFlow se descompone en cuatro responsabilidades independientes, que no deben mezclarse en una sola pieza de código:

| Responsabilidad | Qué hace | Qué NO hace | Depende de |
|---|---|---|---|
| **Estructura visual (Layout Shell)** | Renderiza sidebar o nav inferior según el breakpoint actual; recibe la lista de nav items y cuál está activo | No decide autenticación, no hace fetch de datos, no conoce `hasToken()` | Nada — es puramente presentacional |
| **Guard de rutas (Route Guard)** | Antes de renderizar una ruta protegida, pregunta `hasToken()` (Context.md 8.2/8.5); si no hay token, redirige a `/login` | No sabe cómo se ve el sidebar ni el nav inferior; no hace fetch del perfil | `hasToken()` — ya definida en `SpecHttp.md`, sección 2 |
| **Perfil de sesión (data-fetching)** | Al montar `/home`, llama a `GET /users/me` para mostrar avatar, nombre y email en el sidebar (Context.md 5.3) | No decide qué layout renderizar ni si la ruta está protegida | El slice `auth` (`user`, `isAuthenticated` — Context.md 8.4 / `SpecState.md` sección 2) |
| **Estado de navegación activa** | Calcula qué nav item resaltar según la ruta actual | No sabe nada de autenticación ni de breakpoints | La ruta actual únicamente |

Esta separación existe porque cada una cambia por razones distintas: el breakpoint cambia por el tamaño de pantalla, el guard cambia por el estado de sesión, el perfil cambia por la respuesta de `GET /users/me`, y el nav activo cambia por la ruta — mezclarlas acopla cosas que Context.md ya distingue como conceptos separados (7.3 aplica el mismo principio de "una sola dirección de dependencia" al cliente HTTP; aquí se aplica el mismo criterio al layout).

---

## 2. Estructura del Sidebar (Context.md 5.3)

**Elementos, de arriba hacia abajo:**

1. Logo + wordmark de TicketFlow
2. Elementos de navegación:
   - 🎫 **Buy tickets** → `/buy` — funcional
   - 📋 **My tickets** → `/bookings` — funcional
   - 🔍 **Explore** → deshabilitado, badge *"Soon"* (`// TODO`) — funcionalidad futura sin endpoint en el backend (Context.md 9)
   - ❤️ **Favorites** → deshabilitado, badge *"Soon"* (`// TODO`) — funcionalidad futura sin endpoint en el backend (Context.md 9)
3. Sección inferior:
   - Avatar del usuario + nombre + email — poblado desde el slice `auth` (`user`), tras `GET /users/me` al montar `/home`
   - Botón **Logout** — invoca el flujo ya definido en `SpecAuth.md` (sección 3): `POST /auth/logout` → `clearToken()` → redirección a `/login`

### 2.1 Dos sentidos distintos de "activo" — aclaración necesaria de lectura

Context.md usa la palabra "activo" con dos significados distintos que no deben confundirse:

1. **Item habilitado/funcional** (Context.md 5.3, junto a "Buy tickets → /buy (activo)"): distingue los nav items que sí funcionan (**Buy tickets**, **My tickets**) de los que están deshabilitados con badge "Soon" (**Explore**, **Favorites**).
2. **Item visualmente resaltado como seleccionado** (Context.md 5.3: *"El nav item activo se resalta con un borde izquierdo en aurora-orange"*): es el nav item cuya ruta coincide con la ruta actual del navegador. Este es un concepto de "Estado de navegación activa" (sección 1), no de habilitación.

Solo **Buy tickets** y **My tickets** pueden alcanzar el segundo estado (resaltado), porque son las únicas rutas navegables (`/buy`, `/bookings`); **Explore** y **Favorites** nunca pueden estar visualmente activos porque no tienen ruta a la que apuntar.

El color del borde izquierdo es `--color-aurora-orange` (`#D08770`), token ya definido en Context.md 2.2 — no se redefine aquí.

---

## 3. Breakpoint de navegación móvil

Fuente: Context.md 3.4 (tabla de breakpoints) + Context.md 5.3 (layout condicional) + aclaración de esta conversación para el caso Tablet.

| Breakpoint | Ancho | Layout de navegación |
|---|---|---|
| Mobile | `< 768px` | Navegación inferior |
| Tablet | `768px – 1024px` | Navegación inferior *(aclarado en esta conversación — Context.md no lo especifica)* |
| Desktop | `> 1024px` | Sidebar fijo |

El punto de corte único es, por lo tanto, **`1024px`**: por encima se renderiza el sidebar fijo; en `1024px` o por debajo, la navegación inferior. Este es el único dato que la "Estructura visual" (sección 1) necesita para decidir qué renderizar — no consulta autenticación ni datos de perfil para tomar esta decisión.

```mermaid
flowchart LR
    W[Ancho de viewport] --> D{"> 1024px?"}
    D -->|Sí| SIDEBAR[Sidebar fijo]
    D -->|No| BOTTOMNAV["Navegación inferior
    (cubre Mobile y Tablet)"]
```

---

## 4. Tabla de Rutas y Guards (Context.md 8.5)

Reproducida sin modificaciones:

| Ruta | Requiere sesión | Si no autenticado |
|---|---|---|
| `/login` | No | — |
| `/home` | Sí | Redirige a `/login` |
| `/buy` | Sí | Redirige a `/login` |
| `/bookings` | Sí | Redirige a `/login` |

**Contrato del guard (Context.md 8.5):** *"El guard, en cualquier framework, se resuelve preguntando `hasToken()` (8.2) antes de renderizar la ruta."* Este documento no redefine `hasToken()` — solo especifica cuándo y sobre qué rutas se invoca.

Relación de anidación de rutas (Context.md 5.1):
```
/login
/home
  ├── /buy          (flujo de compra — 5 pasos)
  └── /bookings     (mis reservaciones)
```
`/buy` y `/bookings` se navegan a través del layout persistente de `/home` (el sidebar/nav inferior descrito en la sección 2 permanece visible mientras se navega entre ellas).

### 4.1 Diagrama Mermaid — flujo de la tabla de rutas

```mermaid
flowchart TD
    Start([Usuario navega a una ruta]) --> IsLogin{"¿Ruta = /login?"}

    IsLogin -->|Sí| RenderLogin["Renderizar /login
    (sin guard — pública)"]

    IsLogin -->|No| Guard{"hasToken()? (8.2)"}

    Guard -->|No| RedirectLogin["Redirigir a /login"]

    Guard -->|Sí| WhichRoute{"¿Qué ruta?"}

    WhichRoute -->|/home| RenderHome["Renderizar /home
    con Sidebar / Nav inferior"]
    WhichRoute -->|/buy| RenderBuy["Renderizar /buy
    dentro del layout de /home"]
    WhichRoute -->|/bookings| RenderBookings["Renderizar /bookings
    dentro del layout de /home"]
```

---

## 5. Resumen de invocaciones entre capas

| Evento | Quién actúa | Función/dato consumido |
|---|---|---|
| Navegación a `/home`, `/buy` o `/bookings` | Route Guard | `hasToken()` (Context.md 8.2) |
| Montaje de `/home` | Capa de perfil de sesión | `GET /users/me` → puebla `auth.user` (`SpecState.md` sección 2) |
| Click en **Logout** | Capa de perfil de sesión (reutiliza el flujo de `SpecAuth.md`) | `POST /auth/logout` → `clearToken()` (Context.md 8.2) |
| Resize del viewport | Estructura visual (Layout Shell) | Ancho de viewport vs. `1024px` (sección 3) |
| Cambio de ruta actual | Estado de navegación activa | Comparación de ruta actual contra `/buy` y `/bookings` |

Ninguna de estas capas necesita conocer los detalles internos de las otras — el Guard no sabe cómo se ve el sidebar, la Estructura visual no sabe qué es `hasToken()`, y el Estado de navegación activa no sabe nada de sesión.

---

## 6. Pendientes de confirmar

- **`/login` cuando el usuario ya está autenticado:** Context.md 8.5 solo documenta la columna "Si no autenticado" para `/login`; no especifica si un usuario ya autenticado que visita `/login` debe ser redirigido automáticamente a `/home`. No se asume ningún comportamiento — se señala como pendiente.
- **Contenido propio de `/home` sin sub-ruta seleccionada:** Context.md describe `/home` como el hub con sidebar/nav (5.3) y muestra `/buy` y `/bookings` como anidados (5.1), pero no detalla qué se renderiza en el área de contenido cuando la ruta activa es exactamente `/home` (sin navegar aún a `/buy` ni `/bookings`). No se documenta un estado vacío o de bienvenida para ese caso — se señala como pendiente.
