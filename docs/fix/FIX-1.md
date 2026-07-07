# FIX-1 — Paginación en `/buy` (Paso 1: Seleccionar Evento)

## Motivación

Al igual que `/bookings` pagina sus resultados (`SpecBookings.md` §3), se pidió que el
grid de eventos del Paso 1 del Purchase Flow (`/buy`) también se cargue paginado, en
lugar de traer los 20 eventos del seed data de una sola vez.

## Endpoint usado

```
GET /events/paginated?page=<n>&limit=6
```

**Nota respecto al Spec:** `SpecPurchase.md` §5 documenta explícitamente que `GET
/events` (el endpoint hasta ahora usado en el Paso 1) "no tiene paginación y siempre
devuelve la lista completa" — confirmado también en el Postman collection
(`docs/ticketflow-api.postman_collection.json`). Ni el Postman collection ni ningún
Spec documentan `GET /events/paginated`. Se verificó manualmente contra el backend
local (`http://localhost:3000`) que el endpoint existe y responde con el mismo shape
que `GET /bookings`:

```json
{ "data": [ /* 6 eventos */ ], "pagination": { "page": 1, "limit": 6, "total": 20, "totalPages": 4 } }
```

Este documento deja constancia del gap: el endpoint es real y funcional, pero no está
descrito en el Spec ni en el Postman collection. No se modificó `SpecPurchase.md`
(prohibido por `CLAUDE.md`) — este archivo (`docs/fix/`) es el registro de la
desviación.

## Cambios de código

| Archivo | Cambio |
|---|---|
| `src/api/endpoints/eventsApi.ts` | Se agrega `getEventsPaginated()` + tipos (`GetEventsPaginatedParams`, `EventsPagination`, `GetEventsPaginatedResponse`) para `GET /events/paginated`. `getEvents()` (lista completa) se conserva intacto — sigue siendo el wrapper del endpoint documentado en el Postman collection, aunque ya no lo consuma ningún componente. |
| `src/features/purchase/hooks/useEventSelector.ts` | Reemplaza la llamada a `getEvents()` por `getEventsPaginated({ page, limit: 6 })`. Se agrega estado local `page`/`totalPages`, expuestos junto con `setPage`. El `limit` queda fijo en `6` (no configurable desde la UI). |
| `src/features/purchase/components/EventsPagination.tsx` | Nuevo componente de UI puro — Previous / números de página / Next, mismo patrón que `BookingsPagination.tsx`. Se mantiene separado (no se reutiliza el de `bookings`) para no acoplar dos features ni modificar código ya cubierto por tests. |
| `src/features/purchase/components/EventSelector.tsx` | Consume `page`/`totalPages`/`setPage` del hook y renderiza `EventsPagination` debajo del grid de eventos. |
| `src/features/purchase/components/EventSelector.css` | Estilos de `.events-pagination*`, calcados de `.bookings-pagination*` (`BookingsList.css`) para mantener consistencia visual. |

## Comportamiento

- Al montar el Paso 1, se pide la página 1 (6 eventos).
- Cambiar de página dispara `GET /events/paginated?page=<n>&limit=6` y reemplaza el
  grid completo.
- Como `EventSelector` permanece montado durante todo el stepper (mismo criterio que
  ya documentaba `useEventSelector.ts` para el caché en memoria), volver del Paso 2 al
  Paso 1 sin cambiar de página no repite el fetch.
- No hay sincronización con la URL: a diferencia de `/bookings`, `SpecPurchase.md` no
  establece la URL como fuente de verdad para el Paso 1, así que `page` vive solo en
  el estado del hook.

## Pendiente

- Confirmar con el equipo de backend si `GET /events/paginated` se documentará
  formalmente en el Postman collection y en `SpecPurchase.md` (fuera del alcance de
  este fix, que no puede modificar `docs/Spec*.md`).

## Siguiente paso

Actualizar/crear los unit tests de `eventsApi.ts`, `useEventSelector.ts`,
`EventSelector.tsx` y `EventsPagination.tsx` para cubrir el nuevo comportamiento de
paginación.
