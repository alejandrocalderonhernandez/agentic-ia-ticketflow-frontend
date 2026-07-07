# FIX-2 — Sidebar, íconos, toasts, PayPal, footer y validaciones

> Todos los puntos de esta petición fueron pedidos directamente en el chat, fuera de
> `docs/tickets/` y sin un `docs/Spec*.md` que los respalde. Como en `FIX-1.md`, no se
> modificó ningún `docs/Spec*.md` (prohibido por `CLAUDE.md`) — este documento es el
> registro de las decisiones y de los gaps frente al Spec existente.
>
> **Alcance de esta entrega:** solo implementación. Los tests unitarios rotos por estos
> cambios (ver sección "Impacto en tests") se dejaron sin tocar a propósito, a la espera
> de tu validación antes de crearlos/modificarlos.

---

## 1. Sidebar fijo a 100vh

**Problema:** `.nav-shell-sidebar` usaba `min-height: 100vh` dentro de un contenedor
`display: flex` sin `position: sticky`. Si el contenido central (`.nav-shell-content`)
crecía más allá de 100vh (una lista larga en `/bookings`, por ejemplo), todo el
contenedor flex crecía con él y el sidebar se estiraba y scrolleaba junto con la
página, en vez de quedarse fijo a la altura del viewport.

**Cambio** (`src/shared/layout/NavShell.css`): `.nav-shell-sidebar` ahora usa
`height: 100vh` (en vez de `min-height`) + `position: sticky; top: 0;` +
`align-self: flex-start` + `overflow-y: auto` (por si el propio sidebar llegara a
necesitar scroll interno). El sidebar permanece anclado al viewport sin importar
cuánto crezca `.nav-shell-content`, que sigue scrolleando con la página normalmente.

---

## 2. Librería de íconos — `lucide-react`

Se agregó **`lucide-react`** (`^1.23.0`) como dependencia. Es SVG puro, sin fuente
web ni CSS adicional, tree-shakeable (cada ícono es su propio módulo) y con tipado
TypeScript nativo — encaja con el resto del stack (React 19, sin librerías de UI
preexistentes).

**Íconos aplicados:**

| Zona | Íconos |
|---|---|
| Sidebar (`NavShell.tsx`) | Logo (`Ticket`), nav items (`Ticket`, `ClipboardList`, `Search`, `Heart`), botón Logout (`LogOut`) |
| Login | `Mail` (email), `Lock` (password), `Eye`/`EyeOff` (toggle), `LogIn` (submit), `UserPlus`/`KeyRound` (acciones deshabilitadas) |
| Tus datos (Paso 2) | `User` ×2 (nombre/apellido), `Mail`, `Phone` |
| Payment (Paso 4) | `CreditCard` (número de tarjeta y método card), `Calendar` (expiración), `Lock` (CVV), `User` (cardholder), `Wallet` (método/pago PayPal) |
| Botones Back/Next del stepper | `ChevronLeft`/`ChevronRight` (EventSelector, ContactDetailsForm, SeatMapSelector, PaymentForm) |
| Confirmación (Paso 5) | `Ticket` ("View my tickets"), `RefreshCw` ("Buy another") |
| My Bookings | `Search` (buscador de eventos), `XCircle` (Cancelar, en tabla y modal), `Undo2` ("No, volver" del modal) |

**Nota — logos de redes sociales:** `lucide-react` **no incluye** logos de marca
(Facebook/Instagram/X/LinkedIn fueron removidos del paquete). Para el footer (sección
5) se usan badges circulares con iniciales en vez de sumar una segunda librería de
íconos solo para 4 logos — mismo patrón visual que el avatar de usuario del sidebar
(`.nav-shell-user-avatar`).

---

## 3. Toast notifications

`src/shared/components/toastPlaceholder.ts` era, literalmente, un placeholder: su
propio comentario decía *"El componente Toast real... se implementará en un ticket
futuro"*, y los interceptores de `httpClient` lo usaban solo para no fallar
silenciosamente ante 403/500 (`console.warn`). Esta entrega es ese ticket futuro.

**Cambios:**
- Se agregó **`react-hot-toast`** (`^2.6.0`).
- Nuevo `src/shared/components/Toast.tsx`: expone `showToast.success(msg)` /
  `showToast.error(msg)` y `<AppToaster />` (montado una sola vez en
  `src/app/App.tsx`, con estilos que reutilizan los tokens Nord del proyecto).
- Se **eliminaron** `toastPlaceholder.ts` y su test `toastPlaceholder.test.ts` — no
  tenía sentido dejar un test cubriendo un placeholder que ya no existe. Es la única
  excepción a "no tocar tests" en esta entrega: es limpieza 1:1 ligada al borrado del
  archivo que cubría, no una modificación de cobertura de una feature.
- `httpClient.ts`: los 403/500 del interceptor ahora usan `showToast.error(...)` real.

**Dónde se disparan toasts nuevos** (además del interceptor global):
- `useLoginForm.ts`: credenciales inválidas / error genérico de login.
- `useCancelBooking.ts`: éxito al cancelar, y error en `409 INVALID_TRANSITION` /
  `404 BOOKING_NOT_FOUND` (revalidación).
- `usePaymentForm.ts`: pago aprobado (éxito), `402 PAYMENT_DECLINED`,
  `409 SEAT_UNAVAILABLE`, y error genérico.

**Decisión de alcance (no pedida explícitamente, pero necesaria para no romper UX):**
el toast **complementa**, no reemplaza, los mensajes inline ya existentes
(`role="alert"`/`role="status"` en los formularios). Los errores de **validación de
campo** (obligatoriedad, formato) siguen siendo solo inline — un toast por cada tecla
inválida sería ruido, no una notificación. El toast se reserva para resultados de
operaciones asíncronas (login, cancelación, pago), que es el uso estándar de este
patrón de UI.

---

## 4. Redirect simbólico a PayPal

Al hacer click en **"Pay with PayPal"**, `usePaymentForm.ts` (`payWithPaypal`) ahora
abre `https://www.paypal.com` en una **pestaña nueva** (`window.open(..., '_blank',
'noopener,noreferrer')`) antes de continuar con el flujo de pago simulado existente
(`processPayment` → `createBooking` → Paso 5).

**Decisión explícita, no pedida en detalle por el usuario:** se optó por pestaña
nueva (no `window.location.href` en la misma pestaña) porque un redirect real en la
misma pestaña sacaría al usuario del stepper y nunca volvería a ver el Paso 5
(Confirmation) — rompería por completo el flujo de compra simulado que
`SpecPurchase.md §3` ya documenta como *"botón de redirección simulada"*. Se avisa
también en el texto de ayuda del método PayPal (`payment-paypal-hint`).

---

## 5. Footer con redes sociales

Nuevo `src/shared/layout/Footer.tsx` + `Footer.css`, montado dentro de
`<main className="nav-shell-content">` en `NavShell.tsx` (después de `{children}`) —
aparece en `/home`, `/buy` y `/bookings`, scrolleando con el contenido de cada
página. **No se agregó a `/login`** (pantalla pública, fuera del shell de
`NavShell`) — se señala como decisión de alcance, no pedida explícitamente.

4 badges circulares (Facebook/Instagram/X/LinkedIn, iniciales — ver sección 2) como
`<a>` **sin `href`** y `aria-disabled="true"`, tal como se pidió: puramente
representativos, no funcionales.

---

## 6. Validaciones de formulario

### 6.1 Email y Phone (Paso 2 — Tus datos)

`SpecPurchase.md §3/§8` documentaba explícitamente que Context.md solo exige
obligatoriedad, sin formato — quedaba señalado como pendiente. Esta entrega resuelve
ese pendiente, pedido ahora explícitamente:

`src/schemas/user.schema.ts` (`contactDetailsSchema`):
- `email`: `/^[\w.+-]+@[\w-]+\.[a-zA-Z]{2,}$/`
- `phone`: `/^\+?\d{7,15}$/` (dígitos, `+` internacional opcional, 7–15 dígitos —
  compatible con el formato del seed data, ej. `+525511223344`)

### 6.2 Payment (Paso 4)

- **Expiration date → date picker nativo:** el input pasó de texto enmascarado
  `MM/YY` a `<input type="month">`. El navegador entrega `YYYY-MM` directamente, así
  que se eliminó el autoformateo manual (`formatExpirationDate`,
  `handleExpirationDateChange`) — ya no aplica con un input nativo. El schema
  (`payment.schema.ts`) valida `^\d{4}-(0[1-9]|1[0-2])$`.
  **Gap frente al Spec:** `SpecPurchase.md §3` documentaba el formato de máscara
  `MM/YY` como texto libre — este cambio lo reemplaza por completo por un control
  nativo, pedido explícitamente fuera del Spec.
- **Cardholder name — mínimo dos palabras:** nueva regex
  `/^\p{L}+(?:\s+\p{L}+)+$/u` (al menos dos secuencias de letras separadas por
  espacio — nombre + apellido).
- `cardNumber` y `cvv` no cambiaron (ya tenían regex de máscara desde antes).

No se agregó algoritmo de Luhn ni verificación de fecha de expiración futura —
sigue sin estar pedido ni documentado (`SpecPurchase.md §8`, pendiente ya señalado).

---

## 7. TODO del Login

Se quitaron los dos badges `<span className="login-todo-badge">TODO</span>`
visibles en "Create account" y "Forgot your password?" (`LoginPage.tsx`), junto con
la regla CSS `.login-todo-badge` (ya sin uso). Ambos botones **siguen
deshabilitados** — solo se removió la etiqueta "TODO" visible al usuario final; no
hay backend para estas acciones (mismo motivo ya documentado para "Explore"/
"Favorites" en `SpecLayout.md §2`).

---

## 8. Impacto en tests (pendiente de tu validación)

Estos cambios de fuente dejan sin actualizar los siguientes tests (confirmado con
`tsc -p tsconfig.app.json --noEmit`, sin errores fuera de archivos `*.test.*`):

| Archivo de test | Por qué falla |
|---|---|
| `src/api/httpClient.test.ts` | Importa el `toastPlaceholder` eliminado |
| `src/shared/layout/NavShell.test.tsx` | `NavItem.icon` pasó de `string` (emoji) a `LucideIcon` |
| `src/features/purchase/hooks/usePaymentForm.test.tsx` | Usa `formatExpirationDate`/`expirationDateField`/`handleExpirationDateChange`, eliminados |
| `src/features/purchase/components/PaymentForm.test.tsx` | El campo expiration date cambió de texto enmascarado a `type="month"` |
| `src/features/purchase/components/ContactDetailsForm.test.tsx` | Falla preexistente de tipos en el mock de `onSubmit` (no relacionada a este fix, ver nota) |

No se tocó ninguno de estos archivos de test. Quedo a la espera de tu validación de
los cambios de arriba antes de actualizar/crear los tests correspondientes
(`useEventSelector`, `NavShell`, `usePaymentForm`, `PaymentForm`, `Footer`,
`useLoginForm`, `useCancelBooking`, `LoginPage`, `Toast`).
