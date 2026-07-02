# SpecSeatMap.md — Especificación del mapa de asientos (Step 3) de TicketFlow

> Basado en `Context.md` (PRD TicketFlow v1.0.0), sección 5.4 Step 3 ("Select Your Seat"), sección 4 (Seed Data — Venues) y sección 10 (Out of Scope).
> Documento agnóstico de framework — aplica igual a React, Angular o Vue (sección 3.3 del PRD). Todo el código se expresa en JS/pseudocódigo plano.

---

## 1. Los 3 layouts de venue

**Fuente de datos:** `GET /events/:id/seats` devuelve `venueType`, `zones` y `seats` (PRD 5.4 Step 3). El `venueType` determina qué componente de layout se renderiza.

### 1.1 Arena (`venueType: "arena"`)
- Venue seed correspondiente: `ven-001 Nova Arena` (PRD sección 4).
- Asientos en **círculos concéntricos** alrededor de un escenario central.
- **4 anillos × 12 asientos = 48 asientos.**
- Etiqueta de escenario ("Stage") en el centro.
- **Renderizado explícitamente con SVG** (PRD 5.4, "What it teaches": *"SVG rendering from scratch (arena layout)"*).

### 1.2 Halfmoon (`venueType: "halfmoon"`)
- Venue seed correspondiente: `ven-002 Luna Center` (PRD sección 4).
- Filas con **indentación progresiva** — estilo teatro.
- **6 filas × 10 asientos = 60 asientos.**
- Escenario en la parte superior central.

### 1.3 Flat (`venueType: "flat"`)
- Venue seed correspondiente: `ven-003 Teatro Ámbar` (PRD sección 4).
- **Grid rectangular simple.**
- **8 filas × 10 asientos = 80 asientos.**
- Escenario en la parte superior.

### 1.4 Selección de layout (Separation of Concerns)
El componente que decide **qué** layout renderizar no debe conocer los detalles internos de cómo se dibuja cada uno:

```js
// seatmap/layoutResolver.js
export function resolveLayoutComponent(venueType) {
  switch (venueType) {
    case 'arena':    return 'ArenaLayout';
    case 'halfmoon': return 'HalfmoonLayout';
    case 'flat':      return 'FlatLayout';
    default:
      throw new UnknownVenueTypeError(venueType);
  }
}
```

> ⚠️ El PRD solo indica explícitamente **"Rendered with SVG"** para el layout Arena (5.4, "What it teaches"). No especifica la técnica de renderizado para Halfmoon y Flat — este documento propone SVG también para esos dos layouts por consistencia visual y reutilización de la lógica de estado del asiento (sección 3), pero **no es un requisito literal del PRD** para esos dos casos. Alternativamente podrían implementarse con grid/flex + CSS.

---

## 2. Leyenda de zonas

**Regla literal del PRD (5.4 Step 3):**
> "Zone legend: displayed below the map — zone name, color dot, price."

- Fuente de datos: `zones` en la respuesta de `GET /events/:id/seats` — cada zona define color y precio (PRD 5.4: *"Response includes zones → color and price per zone"*).
- Ubicación: debajo del mapa de asientos.

```js
// seatmap/ZoneLegend (pseudocódigo de presentación)
function renderZoneLegend(zones) {
  return zones.map((zone) => ({
    name: zone.name,
    colorDot: zone.color,
    priceLabel: `$${zone.price.toFixed(2)}`,
  }));
}
```

### 2.1 Popover de asiento
**Regla literal del PRD:**
> "Seat popover: on hover/click of available seat — shows row, column, zone, price."

```js
// seatmap/seatPopover.js
export function buildPopoverContent(seat, zone) {
  return {
    row: seat.row,
    col: seat.col,
    zoneName: zone.name,
    price: zone.price,
  };
}
```
> El PRD indica el popover solo para asientos **disponibles** ("of available seat"). No especifica comportamiento de popover sobre asientos ocupados — se asume que no aplica, dado que esos asientos no son interactivos (sección 3).

---

## 3. FSM del asiento

### 3.1 Estados documentados (PRD 5.4, tabla de "Seat states")

| Estado | Color | Interacción |
|---|---|---|
| `available` | `--color-aurora-green` | Clickable |
| `occupied` | `--color-bg-lighter` | Disabled |
| `selected` | `--color-aurora-orange` | Clickable (deselecciona) |

### 3.2 Transiciones válidas y aclaración importante

> ⚠️ **Aclaración de fidelidad al contexto:** la solicitud pide modelar la FSM como `available → selected → occupied`, pero Context.md **no documenta una transición de `occupied` disparada por el usuario ni por el sistema en tiempo real**. La sección 10 del PRD (Out of Scope) excluye explícitamente:
> - "Real-time seat locking (race conditions)"
>
> Esto significa que, según el contexto, `occupied` es un **estado inicial** que llega ya fijado en la respuesta de `GET /events/:id/seats` (asientos ya vendidos en la seed data), **no** un estado al que un asiento transicione en vivo mientras el usuario interactúa con el mapa. La única transición controlada por el usuario, según el PRD, es `available ↔ selected`.
>
> Se documenta la FSM completa (incluyendo `occupied`) para cubrir el ciclo de vida del dato, dejando explícito que la flecha `available/selected → occupied` **no está soportada por el alcance actual del backend/PRD** y solo podría materializarse mediante un mecanismo fuera de alcance (ver sección 6, Polling, como alternativa conceptual no implementada).

### 3.3 Tabla de transiciones

| Estado actual | Evento | Estado siguiente | Origen |
|---|---|---|---|
| `available` | `SEAT_CLICKED` | `selected` | Usuario — PRD 5.4 ("Selected", clickable) |
| `selected` | `SEAT_CLICKED` (mismo asiento) | `available` | Usuario — PRD 5.4 ("Clickable — deselects") |
| `selected` (asiento A) + `SEAT_CLICKED` sobre asiento B disponible | — | A vuelve a `available`, B pasa a `selected` | Selección única — PRD 5.4 Step 3 ("select **one** seat") |
| `occupied` | `SEAT_CLICKED` | *(sin efecto)* | Estado disabled — PRD 5.4 ("Disabled") |
| *(cualquiera)* | dato inicial del backend | `occupied` o `available` | Snapshot de `GET /events/:id/seats` — no es una transición runtime, es el estado inicial |
| `available` / `selected` | *(evento en vivo de otro usuario reservando)* | `occupied` | ⚠️ **No soportado** — "Real-time seat locking" está fuera de alcance (PRD 10) |

### 3.4 Definición declarativa (por asiento individual)

```js
// seatmap/seatFsm.js
export function seatTransition(currentState, event) {
  if (currentState === 'occupied') {
    return currentState; // disabled — ningún evento de usuario lo modifica (PRD 5.4)
  }

  if (currentState === 'available' && event === 'SEAT_CLICKED') {
    return 'selected';
  }

  if (currentState === 'selected' && event === 'SEAT_CLICKED') {
    return 'available';
  }

  return currentState;
}
```

### 3.5 Regla de selección única a nivel de mapa (no del asiento individual)
Separado de la FSM por-asiento: el mapa completo mantiene **como máximo un asiento en `selected`**, ya que el propósito del Step 3 es "select **one** seat" (PRD 5.4):

```js
// seatmap/selectionCoordinator.js
export function selectSeat(seats, seatId) {
  return seats.map((seat) => {
    if (seat.id === seatId && seat.state === 'available') {
      return { ...seat, state: 'selected' };
    }
    if (seat.id === seatId && seat.state === 'selected') {
      return { ...seat, state: 'available' }; // deselecciona
    }
    if (seat.state === 'selected' && seat.id !== seatId) {
      return { ...seat, state: 'available' }; // libera el anterior
    }
    return seat;
  });
}
```

---

## 4. SVG Rendering

**Aplica de forma explícita y documentada al layout Arena** (ver sección 1.4 para la aclaración sobre Halfmoon/Flat).

### 4.1 Estructura conceptual del SVG del layout Arena
- 4 anillos concéntricos, 12 asientos por anillo (48 total).
- Etiqueta "Stage" en el centro.
- Cada asiento es un elemento gráfico individual (ej. `<circle>` o `<rect>`) posicionado por coordenadas polares (ángulo + radio del anillo).

```js
// seatmap/arena/computeArenaPositions.js
// Pseudocódigo — sin sintaxis de framework
export function computeSeatPosition(ring, seatIndexInRing, totalPerRing = 12) {
  const angle = (seatIndexInRing / totalPerRing) * 2 * Math.PI;
  const radius = BASE_RADIUS + ring * RING_SPACING;
  return {
    x: CENTER_X + radius * Math.cos(angle),
    y: CENTER_Y + radius * Math.sin(angle),
  };
}
```

### 4.2 Color por estado
El color de cada asiento en el SVG se resuelve a partir del estado de la FSM (sección 3), no al revés — el SVG es una capa de presentación pura que consulta el estado, nunca lo modifica directamente:

```js
function seatColor(state) {
  switch (state) {
    case 'available': return 'var(--color-aurora-green)';
    case 'selected':  return 'var(--color-aurora-orange)';
    case 'occupied':  return 'var(--color-bg-lighter)';
    default: return 'var(--color-bg-lighter)';
  }
}
```

---

## 5. Error Boundary como fallback

> ⚠️ **Nota de fidelidad al contexto:** Context.md **no menciona Error Boundaries**. Se incluye aquí porque fue solicitado explícitamente en este encargo, como una capa de resiliencia razonable dado que el mapa de asientos es el componente de mayor complejidad de renderizado del flujo (PRD 5.4, "Complex state management (seat selection)"), pero no es un requisito documentado en el PRD.

### 5.1 Propósito
Aislar fallos de renderizado del mapa de asientos (por ejemplo, datos malformados de `zones`/`seats`, o un `venueType` no reconocido por `layoutResolver`, sección 1.4) para que un error en el SVG del mapa **no tumbe todo el stepper de compra**.

### 5.2 Contrato conceptual (sin sintaxis de framework)
```
ErrorBoundary(SeatMapContainer)
  ├── intenta renderizar: ArenaLayout | HalfmoonLayout | FlatLayout
  └── si ocurre una excepción durante el render:
        → renderiza un fallback: "No pudimos cargar el mapa de asientos. Intenta de nuevo."
        → opcionalmente: botón "Reintentar" que vuelve a solicitar GET /events/:id/seats
```

### 5.3 Separación de responsabilidad
El Error Boundary es una capa **externa** a `seatFsm`, `selectionCoordinator` y `layoutResolver` — no contiene lógica de negocio, solo captura errores de render y decide qué UI de reemplazo mostrar. Esto es coherente con la Separation of Concerns aplicada en `SpecAuth.md` y `SpecLayout.md`: cada módulo tiene una única responsabilidad, y "manejar fallos de render" es una responsabilidad propia, distinta de "calcular posiciones SVG" o "resolver el estado del asiento".

---

## 6. Polling como alternativa conceptual (no implementada)

> ⚠️ **Nota de fidelidad al contexto:** el PRD excluye explícitamente el "real-time seat locking (race conditions)" del alcance del curso (sección 10, Out of Scope). Por lo tanto, esta sección documenta el polling únicamente como una **alternativa conceptual**, no como algo a implementar en este proyecto.

### 6.1 Problema que resolvería
Sin actualización en tiempo real, dos usuarios podrían ver el mismo asiento como `available` simultáneamente y ambos intentar seleccionarlo/reservarlo — el PRD acepta esta limitación como parte del alcance del curso.

### 6.2 Descripción conceptual del mecanismo (no implementado)
```
Cada N segundos, mientras el usuario está en Step 3:
  → GET /events/:id/seats (refetch)
  → Comparar snapshot anterior vs nuevo
  → Si el asiento actualmente `selected` por el usuario cambió a `occupied`
    en el servidor → mostrar aviso y forzar deselección
```

### 6.3 Por qué no se recomienda implementarlo en este proyecto
- Está explícitamente fuera de alcance (PRD 10).
- El backend es un mock SQLite que **reinicia en cada restart del contenedor** (PRD 3.1) — no está diseñado para reflejar cambios concurrentes reales entre sesiones.
- Se documenta únicamente como referencia arquitectónica para una eventual evolución del producto, no como tarea del curso.

---

## 7. Diagrama Mermaid — FSM del asiento

```mermaid
stateDiagram-v2
    [*] --> available: snapshot inicial\n(GET /events/:id/seats)
    [*] --> occupied: snapshot inicial\n(GET /events/:id/seats)

    available --> selected: SEAT_CLICKED\n(usuario)
    selected --> available: SEAT_CLICKED\n(deselección, mismo asiento)
    selected --> available: se selecciona\notro asiento\n(selección única)

    occupied --> occupied: SEAT_CLICKED\n(sin efecto - disabled)

    available --> occupied: ⚠ No soportado\n(real-time seat locking\nfuera de alcance, PRD 10)
    selected --> occupied: ⚠ No soportado\n(real-time seat locking\nfuera de alcance, PRD 10)

    note right of occupied
        Estado recibido como dato inicial
        del backend, no una transición
        en vivo dentro del alcance del PRD
    end note
```

---

## 8. Resumen de trazabilidad con Context.md

| Sección de este documento | Fuente en Context.md |
|---|---|
| 3 layouts de venue (dimensiones, escenario) | 5.4 Step 3 (Arena, Halfmoon, Flat) |
| Leyenda de zonas y popover | 5.4 Step 3 (literal) |
| FSM del asiento (available/occupied/selected) | 5.4 Step 3 (tabla "Seat states") |
| Exclusión de transición en vivo a `occupied` | 10 (Out of Scope — "Real-time seat locking") |
| SVG rendering | 5.4 Step 3, "What it teaches" (explícito solo para Arena) |
| Error Boundary | ⚠️ No documentado — solicitado en este encargo, propuesta de resiliencia |
| Polling | ⚠️ No documentado e implícitamente descartado por 10 (Out of Scope) — documentado solo como alternativa conceptual, no implementable en este proyecto |

> ⚠️ **Aclaraciones de fidelidad al contexto (resumen):**
> 1. La FSM solicitada (`available → selected → occupied`) se documentó completa, pero se dejó explícito que la transición hacia `occupied` en tiempo real **no está soportada** según el PRD (sección 10) — `occupied` es un estado inicial de datos, no un resultado de interacción.
> 2. SVG está confirmado por el PRD solo para el layout Arena; para Halfmoon y Flat se propone por consistencia, no por requisito explícito.
> 3. Error Boundary y Polling no aparecen en Context.md; se documentan porque fueron pedidos en este encargo, con Polling marcado explícitamente como "no implementar" dado que contradice el alcance definido en la sección 10 del PRD.
