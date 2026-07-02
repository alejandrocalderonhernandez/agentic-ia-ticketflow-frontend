# SpecLayout.md — Especificación de Layout, Rutas y Navegación de TicketFlow

> Basado en `Context.md` (PRD TicketFlow v1.0.0), secciones 3.4 (Responsive Breakpoints), 5.1 (Screen Map), 5.3 (Home/Menu) y 2.2 (Design Principles / paleta Nord).
> Documento agnóstico de framework — aplica igual a React, Angular o Vue (sección 3.3 del PRD). Todo el código se expresa en JS plano.

---

## 1. Principio de diseño: Separation of Concerns

El layout se divide en responsabilidades independientes, de modo que la navegación, la protección de rutas y la presentación visual no estén acopladas entre sí:

| Módulo | Responsabilidad única | No debe hacer |
|---|---|---|
| `routeTable` | Definir la lista de rutas de la app (path, si requiere auth, componente asociado) | No decide si el usuario puede acceder, solo describe la ruta |
| `routeGuard` | Decidir si una ruta protegida puede activarse (según sesión) | No sabe cómo se renderiza el sidebar ni el nav |
| `layoutShell` | Decidir qué variante de navegación mostrar (sidebar vs bottom nav) según el viewport | No sabe qué rutas existen ni si el usuario está autenticado |
| `activeRouteResolver` | Determinar qué item de navegación está "activo" según la ruta actual | No sabe nada de autenticación ni de breakpoints |
| `sidebar` / `bottomNav` (presentación) | Renderizar los items de navegación y el estado visual activo | No decide la lista de rutas ni las reglas de guard |

Esta separación permite, por ejemplo, cambiar el breakpoint de navegación móvil sin tocar la lógica de `routeGuard`, o añadir una ruta nueva sin tocar el componente visual del sidebar.

---

## 2. Tabla de rutas (PRD 5.1)

Estructura literal del Screen Map del PRD:

```
/login
/home
  ├── /buy          (purchase flow — 5 steps)
  └── /bookings     (my reservations)
```

| Ruta | Pantalla | Protegida (requiere sesión) | Layout | Notas |
|---|---|---|---|---|
| `/login` | Login | No | Sin sidebar | Público (PRD 5.2) |
| `/home` | Home / Menu | Sí | Sidebar + contenido | Hub de navegación (PRD 5.3) |
| `/buy` | Purchase Flow (5 pasos) | Sí | Sidebar + stepper | Item de nav "Buy tickets" (PRD 5.4) |
| `/bookings` | My Bookings | Sí | Sidebar + tabla | Item de nav "My tickets" (PRD 5.5) |

> Nota: el PRD no especifica si `/buy` y `/bookings` son rutas hijas anidadas de `/home` a nivel de router (ej. `/home/buy`) o rutas hermanas de nivel superior (`/buy`, `/bookings`) que simplemente comparten el layout del sidebar. El diagrama del Screen Map (5.1) usa indentación visual (`├──`), pero el resto del documento (5.4, 5.5) referencia las rutas como `/buy` y `/bookings` sin prefijo `/home`. Este documento asume rutas de nivel superior que **comparten el mismo layout shell** que `/home`, ya que es la interpretación consistente con el resto de las referencias del PRD. **Debe confirmarse con el equipo si se requiere anidación real en el router.**

### 2.1 Definición declarativa (`routeTable`)

```js
// routing/routeTable.js
export const routeTable = [
  { path: '/login', protected: false, layout: 'none' },
  { path: '/home', protected: true, layout: 'sidebar' },
  { path: '/buy', protected: true, layout: 'sidebar' },
  { path: '/bookings', protected: true, layout: 'sidebar' },
];
```

Este módulo es puramente declarativo: no importa `routeGuard` ni `layoutShell`, para que agregar/quitar rutas no dependa de conocer las reglas de protección o de presentación.

---

## 3. Reglas de Route Guards (PRD 5.3)

**Regla literal del PRD ("What it teaches", sección 5.3):**
> "Route guards (redirect to login if no token)."

Complementa la regla global de 401 ya definida en `SpecAuth.md` (sección 6), pero actúa en un momento distinto: el route guard evalúa **antes de renderizar** una ruta protegida, sin necesidad de esperar una respuesta HTTP.

```js
// routing/routeGuard.js
import { hasToken } from '../services/tokenStorage';
import { routeTable } from './routeTable';

export function canActivate(path) {
  const route = routeTable.find((r) => r.path === path);

  if (!route) {
    return { allowed: false, redirectTo: null }; // ruta inexistente — 404
  }

  if (!route.protected) {
    return { allowed: true };
  }

  return hasToken()
    ? { allowed: true }
    : { allowed: false, redirectTo: '/login' };
}
```

### 3.1 Reglas resumidas

| Escenario | Resultado |
|---|---|
| Ruta pública (`/login`) | Siempre permitida |
| Ruta protegida + token presente | Permitida |
| Ruta protegida + sin token | Redirigir a `/login` |
| Sesión expira durante el uso (401 en cualquier request) | Manejado por el Response Interceptor (`SpecAuth.md`, sección 6), no por `routeGuard` |

`routeGuard` **no** hace la petición `GET /users/me` para validar el token contra el backend — solo verifica su presencia local (PRD no especifica validación de expiración del lado del cliente; la validez real la determina el backend en cada request y se resuelve vía el interceptor 401).

---

## 4. Estructura del Sidebar (PRD 5.3)

**Layout:** sidebar fijo en desktop / navegación inferior en mobile.

### 4.1 Elementos del sidebar

```
Sidebar
├── Logo + wordmark (TicketFlow)
├── Navegación
│   ├── 🎫 Buy tickets   → /buy        (habilitado)
│   ├── 📋 My tickets    → /bookings   (habilitado)
│   ├── 🔍 Explore       → disabled, badge "Soon" (// TODO, PRD 8)
│   └── ❤️ Favorites     → disabled, badge "Soon" (// TODO, PRD 8)
└── Sección inferior
    ├── Avatar + nombre + email (desde GET /users/me)
    └── Botón Logout
```

### 4.2 Definición declarativa de items de navegación

Separado de `routeTable` porque un item de navegación es un concepto de **presentación** (icono, etiqueta, badge), mientras que `routeTable` es un concepto de **enrutamiento** (path, protección):

```js
// layout/navItems.js
export const navItems = [
  { label: 'Buy tickets', icon: '🎫', path: '/buy', enabled: true },
  { label: 'My tickets', icon: '📋', path: '/bookings', enabled: true },
  { label: 'Explore', icon: '🔍', path: null, enabled: false, badge: 'Soon' },
  { label: 'Favorites', icon: '❤️', path: null, enabled: false, badge: 'Soon' },
];
```

> Los items deshabilitados (`Explore`, `Favorites`) corresponden a funcionalidades fuera de alcance del curso (PRD 8, "Future Functionality — TODO").

### 4.3 Sección inferior (usuario + logout)
- **Fuente de datos:** `GET /users/me`, según PRD 5.3 ("On load → GET /users/me to display user info in sidebar"). Este endpoint y su llamada pertenecen a la capa de datos, no al componente visual del sidebar (Separation of Concerns).
- **Logout:** dispara `authService.logout()` (definido en `SpecAuth.md`, sección 4) — el sidebar solo invoca la acción, no conoce el detalle de `POST /auth/logout` ni de `tokenStorage`.

---

## 5. Breakpoint de navegación móvil (PRD 3.4)

Tabla literal de breakpoints del PRD:

| Breakpoint | Ancho | Target |
|---|---|---|
| Mobile | `< 768px` | Smartphones |
| Tablet | `768px – 1024px` | iPads, laptops pequeñas |
| Desktop | `> 1024px` | Web estándar |

**Regla de layout (PRD 5.3):** *"Fixed sidebar (desktop) / bottom navigation (mobile)"*.

> El PRD no especifica explícitamente en qué breakpoint exacto ocurre el cambio de sidebar a bottom nav (no dice si Tablet usa sidebar o bottom nav). Dado que el PRD solo menciona dos variantes ("desktop" y "mobile") y no una tercera para tablet, este documento asume que el corte ocurre en el límite de **Mobile** (`< 768px` → bottom nav; `≥ 768px` → sidebar, cubriendo tablet y desktop con el mismo layout). **Esta es una interpretación, no un valor explícito del PRD — debe confirmarse con diseño si Tablet debe comportarse como Mobile en lugar de como Desktop.**

### 5.1 Resolución del layout (`layoutShell`)

```js
// layout/layoutShell.js
const MOBILE_BREAKPOINT = 768; // px — PRD 3.4

export function resolveNavVariant(viewportWidth) {
  return viewportWidth < MOBILE_BREAKPOINT ? 'bottom-nav' : 'sidebar';
}
```

Este módulo solo traduce un ancho de viewport a una variante de navegación — no conoce `navItems`, ni `routeGuard`, ni datos de usuario.

---

## 6. Comportamiento del estado activo (PRD 5.3)

**Regla literal del PRD:**
> "Active nav item highlighted with aurora-orange left border."

- Token de color: `--color-aurora-orange` (`#D08770`), definido en la paleta Nord del PRD (sección 2.2).
- Aplica tanto al sidebar (desktop/tablet) como, por consistencia, al bottom nav (mobile) — el PRD no distingue tratamiento visual del estado activo entre ambas variantes, solo lo describe una vez en el contexto del sidebar.

### 6.1 Resolución del item activo (`activeRouteResolver`)

Separado de la presentación: este módulo solo compara la ruta actual contra `navItems.path`, sin saber cómo se pinta el borde:

```js
// layout/activeRouteResolver.js
export function getActiveNavItem(navItems, currentPath) {
  return navItems.find((item) => item.enabled && item.path === currentPath) ?? null;
}
```

### 6.2 Aplicación visual (capa de presentación, pseudocódigo sin framework)

```js
// El componente de presentación solo consulta el resultado
// y aplica la clase/estilo correspondiente:
const activeItem = getActiveNavItem(navItems, currentRoute);

navItems.forEach((item) => {
  const isActive = item === activeItem;
  renderNavItem(item, {
    borderLeft: isActive ? '3px solid var(--color-aurora-orange)' : 'none',
  });
});
```

---

## 7. Diagrama Mermaid — Tabla de rutas

```mermaid
flowchart TD
    Start([Usuario navega a una ruta]) --> Check{¿Ruta protegida?}

    Check -->|"/login (no protegida)"| Login[Screen /login]

    Check -->|"/home, /buy, /bookings (protegidas)"| Guard{routeGuard.canActivate}

    Guard -->|"Sin token"| RedirectLogin[Redirigir a /login]
    Guard -->|"Con token"| Layout{layoutShell.resolveNavVariant}

    Layout -->|"viewport < 768px"| BottomNav[Bottom Navigation]
    Layout -->|"viewport >= 768px"| Sidebar[Sidebar fijo]

    BottomNav --> Home[/home]
    BottomNav --> Buy[/buy]
    BottomNav --> Bookings[/bookings]

    Sidebar --> Home
    Sidebar --> Buy
    Sidebar --> Bookings

    Home -->|"nav item: Buy tickets"| Buy
    Home -->|"nav item: My tickets"| Bookings
    Buy -->|"stepper 5 pasos"| Confirmation[Step 5: Confirmation]
    Confirmation -->|"View my tickets"| Bookings
    Confirmation -->|"Buy another"| Buy

    RedirectLogin --> Login
    Login -->|"POST /auth/login exitoso"| Home
```

---

## 8. Resumen de trazabilidad con Context.md

| Sección de este documento | Fuente en Context.md |
|---|---|
| Tabla de rutas | 5.1 (Screen Map) |
| Reglas de Route Guards | 5.3 ("What it teaches") |
| Estructura del sidebar | 5.3 |
| Items de navegación (habilitados/deshabilitados) | 5.3, 8 (Future Functionality) |
| Breakpoint de navegación móvil | 3.4, 5.3 (sidebar desktop / bottom nav mobile) |
| Estado activo (borde aurora-orange) | 5.3, 2.2 (paleta de color) |
| Separation of Concerns (módulos) | Elaboración propia a partir del comportamiento descrito en 5.1, 5.3 y 3.4 |

> ⚠️ **Aclaraciones de fidelidad al contexto (ambigüedades detectadas):**
> 1. El PRD no confirma si `/buy` y `/bookings` son rutas anidadas de `/home` a nivel de router o rutas hermanas que comparten layout. Se asumió la segunda opción por consistencia con el resto del documento.
> 2. El PRD no fija el breakpoint exacto del cambio sidebar↔bottom nav (solo distingue "desktop" y "mobile", sin mencionar tablet explícitamente). Se asumió el límite de `768px` (inicio de Mobile) como corte, cubriendo Tablet con el layout de sidebar.
>
> Ambos puntos deben confirmarse con el equipo de producto/diseño antes de considerarse definitivos.
