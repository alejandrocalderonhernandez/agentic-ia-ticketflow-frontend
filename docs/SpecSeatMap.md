# SpecSeatMap — Seat Map de TicketFlow (Paso 3)

> **Fuente:** Context.md 5.4 Paso 3 (Seleccionar tu Asiento), 8.4 (slice `seatMap`), 11 (Fuera de Alcance). Contrato de datos: `ticketflow-api.postman_collection.json` (Context.md 3.2.1).
>
> **Este documento consume, no redefine**, el slice `seatMap` (`zones`, `seats`, `selectedSeatId`) — definido en Context.md 8.4 y ya descrito en `SpecState.md` sección 4. Aquí se detalla la FSM del asiento, los layouts de venue y el manejo de errores, sin cambiar los campos del slice.
>
> Documento agnóstico de framework de UI — no usa sintaxis de React, Angular ni Vue.

---

## 1. Los 3 layouts de venue

`GET /events/:id/seats` devuelve `venueType`, que determina qué layout renderizar (Context.md 5.4: *"La respuesta incluye `venueType` → determina qué componente de layout renderizar"*). Los tres valores posibles están confirmados en el Postman collection: `"arena" | "halfmoon" | "flat"`.

### 1.1 Arena (`venueType: "arena"`)
- Asientos organizados en **círculos concéntricos** alrededor de un escenario central
- **4 anillos × 12 asientos = 48 asientos**
- **Renderizado con SVG** (Context.md 5.4 — confirmado explícitamente para este layout: *"Renderizado SVG desde cero (layout arena)"*)
- Label del escenario al centro

### 1.2 Halfmoon (`venueType: "halfmoon"`)
- Filas con **indentación progresiva** — estilo teatro
- **6 filas × 10 asientos = 60 asientos**
- Escenario en la parte superior central

### 1.3 Flat (`venueType: "flat"`)
- **Grid rectangular simple**
- **8 filas × 10 asientos = 80 asientos**
- Escenario arriba

> **Nota importante sobre tecnología de renderizado:** Context.md confirma SVG explícitamente **solo para Arena**. Para Halfmoon y Flat, Context.md no especifica si el renderizado también es SVG o si se implementa con otra técnica (por ejemplo, una cuadrícula de elementos posicionados con CSS). No se asume que las tres comparten la misma tecnología — se señala como pendiente en la sección 10.

---

## 2. Estados del asiento

Tabla reproducida de Context.md 5.4, con los tokens de color ya definidos en Context.md 2.2 (no se redefinen aquí):

| Estado | Color | Interacción |
|---|---|---|
| Available | `--color-aurora-green` | Clickable |
| Occupied | `--color-bg-lighter` | Disabled |
| Selected | `--color-aurora-orange` | Clickable (deselecciona) |

Estos tres colores describen el **estado del asiento**, y son distintos del campo `color` que trae cada zona en la respuesta de la API (sección 3) — son dos sistemas de color independientes que no deben confundirse: el color de un asiento en el mapa refleja su estado (`available`/`occupied`/`selected`), mientras que el `color` de una zona se usa específicamente en la leyenda de zonas.

---

## 3. Leyenda de zonas

Context.md 5.4: *"Leyenda de zonas: se muestra debajo del mapa — nombre de zona, punto de color, precio."*

Los datos vienen del array `zones` de `GET /events/:id/seats`:
```json
{ "id": "zon-001", "name": "VIP", "color": "#e94560", "price": 150 }
```
- `name` → nombre de la zona en la leyenda
- `color` → el "punto de color" de la leyenda (hex confirmado por el Postman collection, ej. `#e94560`)
- `price` → precio mostrado junto al nombre

Las zonas vienen **ordenadas por `price` DESC** (confirmado en el Postman collection).

**Distinción crítica del contrato (confirmada en la descripción del Postman collection):** `seat.zone` en `GET /events/:id/seats` es el **ID de zona** (ej. `zon-001`), no el nombre — debe cruzarse contra `zones[].id` para resolver nombre, color y precio de la zona de cada asiento.

**Popover del asiento:** al hacer hover/click sobre un asiento disponible, se muestra fila, columna, zona y precio (Context.md 5.4) — la zona y el precio mostrados en el popover se resuelven con el mismo cruce `seat.zone` → `zones[].id`.

---

## 4. FSM del asiento integrada al slice `seatMap`

Esta FSM combina dos niveles, ambos dentro del mismo slice:

### 4.1 Nivel de slice — ciclo de vida al montar el Paso 3

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> loading: mount Paso 3\nGET /events/:id/seats
    loading --> poblado: 200 OK\nmutación: zones + seats
    loading --> error_evento: 404 EVENT_NOT_FOUND
    error_evento --> [*]: comportamiento de UI\nno documentado (pendiente)
    poblado --> [*]
```

`EVENT_NOT_FOUND` (404) ocurre si el evento seleccionado en el Paso 1 ya no existe al momento de pedir su seat map (Context.md confirma este código en el Postman collection). Context.md no documenta qué debe mostrar la UI en este caso — se señala como pendiente (sección 10), igual que ya se hizo en `SpecPurchase.md` sección 7.

### 4.2 Nivel de asiento — selección y reserva

```mermaid
stateDiagram-v2
    [*] --> available: seat.status = available (servidor)
    [*] --> occupied: seat.status = occupied (servidor)

    available --> selected: click\nmutación: selectedSeatId = seatId\n(reemplaza cualquier selección previa —\nselectedSeatId es un único valor, Context.md 8.4)

    selected --> available: click de nuevo (deselección)\nmutación: selectedSeatId = null

    selected --> occupied: POST /bookings responde\n409 SEAT_UNAVAILABLE\nrevalidación: selectedSeatId = null,\nseat.status se corrige a occupied localmente

    selected --> [*]: POST /bookings responde 201\n(booking creado, avanza al Paso 5)

    occupied --> occupied: no clickable, sin transición posible
```

**Sobre el reemplazo de selección:** `selectedSeatId` es un único valor (no un arreglo, Context.md 8.4), y `POST /bookings` recibe un único `seatId` (confirmado en el Postman collection) — por lo tanto, seleccionar un asiento distinto mientras ya hay uno seleccionado reemplaza la selección anterior. Esto se deduce directamente de la forma singular de ambos campos, no es una regla de negocio añadida.

**Sobre la transición `selected → occupied` por `SEAT_UNAVAILABLE`:** este código (409) ocurre en `POST /bookings` cuando el asiento fue tomado por otro proceso entre la selección y la creación del booking (confirmado en el Postman collection). Al recibir este error, el estado local del asiento estaba desincronizado del backend — la corrección aplicada aquí sigue el mismo principio de **revalidación** ya establecido en `SpecState.md` sección 5.3 para `INVALID_TRANSITION`: en vez de reintentar la misma acción, se corrige el estado local para reflejar la verdad del servidor (el asiento pasa a `occupied`) y se limpia `selectedSeatId`, obligando a elegir otro asiento. El texto exacto del mensaje de error mostrado al usuario no está documentado en Context.md — se señala como pendiente (sección 10), reiterando lo ya anotado en `SpecPurchase.md` sección 7.

---

## 5. SVG rendering

Confirmado únicamente para el layout **Arena** (sección 1.1). Los hechos documentados sobre su estructura:
- Asientos dispuestos en **4 anillos concéntricos** alrededor de un escenario central
- 12 asientos por anillo (48 en total)
- Un label de escenario ubicado al centro de los anillos

Context.md no detalla coordenadas, radios ni fórmulas de posicionamiento — solo la disposición conceptual (anillos concéntricos, escenario central). No se inventa una fórmula geométrica específica; su cálculo exacto queda como parte de la implementación del layout Arena, no de este documento.

Para Halfmoon y Flat, la tecnología de renderizado no está confirmada como SVG (ver nota de la sección 1) — se señala como pendiente.

---

## 6. Error Boundary (concepto)

> **Aviso de conocimiento externo:** Context.md no menciona "Error Boundary" en ningún punto. Este concepto se incorpora aquí porque fue solicitado explícitamente en el encargo, no porque esté respaldado por el contexto del proyecto. Lo que sigue es una descripción general de arquitectura de software, no una regla derivada de Context.md.

Un Error Boundary es un mecanismo que envuelve un árbol de componentes y captura errores de renderizado o de ejecución inesperados dentro de él, mostrando una interfaz de repuesto (*fallback*) en lugar de que el error se propague y rompa el resto de la aplicación.

**Relación con lo que sí está documentado:** Context.md 10 (Requerimientos No Funcionales) exige que *"todos los errores de API se muestran al usuario — nunca fallos silenciosos"*. Ese requisito cubre errores de API (los códigos de las secciones 4 y 9), pero no cubre errores inesperados de renderizado (por ejemplo, un `venueType` fuera del enum `arena | halfmoon | flat`, o una forma de dato corrupta). Un Error Boundary alrededor del árbol de componentes del seat map extendería ese mismo principio ("nunca fallos silenciosos") a esa categoría distinta de errores.

Context.md no especifica el contenido exacto de ese fallback (texto, si permite volver al Paso 1, etc.) — se señala como pendiente (sección 10).

---

## 7. Polling (concepto)

> **Aviso de conocimiento externo:** Context.md tampoco menciona "Polling" en ningún punto. Se incorpora aquí únicamente como concepto, por solicitud explícita del encargo — no se afirma que sea un requisito confirmado del proyecto.

Polling es la técnica de repetir una solicitud (en este caso, `GET /events/:id/seats`) a intervalos regulares mientras el usuario permanece en una pantalla, para reducir la ventana de tiempo en la que la información mostrada queda desactualizada respecto al servidor.

**Relación con lo que sí está documentado:** Context.md 11 excluye explícitamente de alcance el **"Bloqueo de asientos en tiempo real (race conditions)"**. Polling es una técnica distinta y más débil que un bloqueo en tiempo real: refrescar periódicamente el seat map *reduciría* la probabilidad de toparse con `SEAT_UNAVAILABLE` al reservar, pero no la elimina — no garantiza exclusividad del asiento como sí lo haría un bloqueo real. Por eso mencionar Polling aquí como concepto no contradice la exclusión de alcance de Context.md 11, pero tampoco confirma que deba implementarse: Context.md no define un intervalo, ni condiciones de activación, ni si esta técnica forma parte del proyecto.

---

## 8. Errores de negocio relevantes al Seat Map

| Código | Status | Endpoint | Efecto en la FSM |
|---|---|---|---|
| `EVENT_NOT_FOUND` | 404 | `GET /events/:id/seats` | Nivel de slice — estado `error_evento` (sección 4.1); comportamiento de UI no documentado |
| `SEAT_UNAVAILABLE` | 409 | `POST /bookings` | Nivel de asiento — transición `selected → occupied` (sección 4.2), revalidación |

---

## 9. Consumo del slice — resumen

| Campo del slice `seatMap` | Se mutan en | Lo consumen |
|---|---|---|
| `zones` | `GET /events/:id/seats` (200) | Leyenda de zonas (sección 3), popover del asiento |
| `seats` | `GET /events/:id/seats` (200); corrección local ante `SEAT_UNAVAILABLE` | Renderizado del layout (sección 1), colores de estado (sección 2) |
| `selectedSeatId` | Click en asiento `available`; se limpia en deselección o ante `SEAT_UNAVAILABLE` | Habilitación del botón **Next** (Context.md 5.4); payload de `POST /bookings` (`SpecPurchase.md` sección 6.2) |

---

## 10. Pendientes de confirmar

- **Tecnología de renderizado de Halfmoon y Flat:** Context.md solo confirma SVG para Arena; no especifica si los otros dos layouts también usan SVG o una técnica distinta.
- **Comportamiento de UI ante `EVENT_NOT_FOUND` al montar el Paso 3:** mensaje, y si se permite volver al Paso 1 — no documentado.
- **Comportamiento de UI ante `SEAT_UNAVAILABLE` tras un intento de reserva:** texto del mensaje mostrado al usuario — no documentado (ya señalado también en `SpecState.md` y `SpecPurchase.md`).
- **Contenido exacto de un eventual fallback de Error Boundary:** no documentado — concepto introducido por fuera del contexto (sección 6).
- **Parámetros de un eventual Polling** (intervalo, activación/desactivación): no documentados — concepto introducido por fuera del contexto, no un requisito confirmado (sección 7).
