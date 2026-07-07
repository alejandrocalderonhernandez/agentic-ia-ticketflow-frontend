# SpecUI — Sistema Visual de TicketFlow (Glassmorphism)

> Este Spec define el **lenguaje visual** de la aplicación. No define lógica de
> negocio, contratos de API ni estructura de estado — eso vive en
> `SpecState.md`, `SpecHttp.md` y el resto de Specs de arquitectura, que este
> documento no modifica ni contradice.
>
> La paleta de colores y la tipografía de `Context.md` sección 2.2 son fijas.
> Este Spec **nunca** introduce colores nuevos ni cambia los valores hex —
> únicamente combina los tokens ya definidos (bg, snow, frost, aurora) en
> nuevas opacidades, gradientes y resplandores.

---

## 0. Alcance y relación con Context.md 2.2

**Este Spec reemplaza formalmente** los principios de diseño "sin drop
shadows — diseño plano con diferenciación por bordes" y "esquinas
redondeadas fijas (`8px` cards, `4px` inputs/botones)" descritos en
Context.md 2.2. A partir de este documento:

- La profundidad se comunica con **vidrio esmerilado (glassmorphism)**,
  resplandores (glow) y degradados sutiles — no solo con bordes.
- Los radios de esquina aumentan respecto al estándar anterior (ver detalle
  por componente en cada sección).
- Los valores hex de la paleta (2.2) **no cambian** — todo lo de este
  documento se construye combinando esos mismos tokens con opacidad,
  blur y gradientes.

---

## 1. Fundamentos del sistema de vidrio esmerilado

### 1.1 Tokens de vidrio (nuevos, derivados de tokens existentes)

Estos son *composiciones*, no colores nuevos — se definen como variables
CSS adicionales que **referencian** los tokens de Context.md 2.2:

| Token nuevo | Composición | Uso |
|---|---|---|
| `--glass-bg` | `rgba(59, 66, 82, 0.55)` (`--color-bg-medium` con alpha) | Fondo base de cards, sidebar, forms, toasts |
| `--glass-bg-strong` | `rgba(59, 66, 82, 0.75)` | Fondo de vidrio donde se requiere más contraste (tabla de reservaciones, modales) |
| `--glass-border` | `rgba(236, 239, 244, 0.08)` (`--color-snow-3` con alpha baja) | Borde de 1px sobre superficies de vidrio |
| `--glass-blur` | `backdrop-filter: blur(16px)` | Efecto de desenfoque del fondo detrás del vidrio |
| `--glow-selection` | `0 0 0 1px var(--color-aurora-orange), 0 0 16px rgba(208, 135, 112, 0.45)` | Resplandor de selección (cards, asiento seleccionado) |
| `--glow-focus` | `0 0 0 1px var(--color-frost-3), 0 0 12px rgba(129, 161, 193, 0.4)` | Resplandor de foco en inputs |
| `--gradient-primary-btn` | `linear-gradient(135deg, var(--color-frost-2), var(--color-frost-4))` | Fondo del botón primario — extremos de la familia frost (el más claro/vivo y el más oscuro), no tonos intermedios, para maximizar el contraste visible |
| `--gradient-danger-btn` | `linear-gradient(135deg, var(--color-aurora-red), color-mix(in srgb, var(--color-aurora-red) 45%, black))` | Fondo de botones destructivos (Logout, Cancelar reservación) — mismo criterio de contraste máximo entre extremos |

### 1.2 Radios de esquina (actualizados)

| Elemento | Radio anterior | Radio nuevo |
|---|---|---|
| Cards / paneles / toasts / sidebar | `8px` | `16px` |
| Inputs / botones | `4px` | `12px` |
| Íconos circulares (footer, avatar) | — | `50%` (sin cambio, ya eran circulares) |

### 1.3 Reglas de aplicación del vidrio

- El vidrio esmerilado **siempre** necesita algo detrás que se perciba
  desenfocado (el fondo oscuro de la app, una imagen, u otro panel) — nunca
  se usa sobre un fondo plano del mismo color, porque pierde el efecto.
- `backdrop-filter: blur(16px)` + `--glass-bg` + `--glass-border` es la
  combinación base en todos los componentes de esta sección salvo que se
  indique lo contrario.

---

## 2. Fondos de pantalla e imágenes

Assets ya existentes en `src/assets/images/`:

| Archivo | Uso |
|---|---|
| `Login.png` | Imagen de fondo discreta con detalle de código QR |
| `Home.png` | Ilustración cargada de ticket + íconos (asiento, ubicación, QR) |
| `TF-icon.png` | Monograma de marca "TF" (acompaña al wordmark de texto "TicketFlow") |

**Aplicación por pantalla:**

- **Login (`/login`)** — `Login.png` como fondo de página, discreto,
  detrás del panel de vidrio del formulario.
- **Home (`/home`)** — `Home.png` como elemento gráfico principal de la
  pantalla (no como fondo de página, ver sección 8). Fondo de página
  sólido Nord estándar.
- **Buy flow (`/buy`) y My Bookings (`/bookings`)** — se reutiliza
  **la misma imagen `Login.png`**, aplicada de forma mucho más tenue
  (opacidad baja, ej. `0.06`–`0.08`, sin necesidad de blur adicional ya que
  su detalle es discreto) como textura de fondo de página, para dar
  cohesión visual con login sin competir con el contenido (stepper, tabla).
- El monograma `TF-icon.png` acompaña al wordmark de texto en el sidebar
  (sección 5) y en el header de login.

---

## 3. Botones

### 3.1 Primario

- Fondo: `--gradient-primary-btn` (`linear-gradient(135deg, frost-2, frost-4)` —
  los dos extremos de la familia frost, no tonos intermedios, para que el
  degradado se perciba a simple vista).
- **Hover:** el degradado se desplaza sutilmente (animación de
  `background-position` en un gradiente más ancho que el botón, loop suave
  mientras el cursor permanece encima) — sensación de movimiento líquido,
  no un cambio brusco de color.
- **Click (active):** `transform: scale(0.96)` con transición casi
  instantánea (~80ms) como respuesta táctil.
- Radio de esquina: `12px` (ver 1.2).
- Texto: `--color-snow-3` sobre el degradado.

### 3.2 Secundario

- Vidrio esmerilado simple: `--glass-bg` + `--glass-blur` + `--glass-border`.
- Sin degradado.
- Hover: aumenta ligeramente la opacidad del fondo de vidrio
  (`--glass-bg` → `--glass-bg-strong`), sin glow.
- Click: mismo `scale(0.96)` que el primario, para consistencia de la
  respuesta táctil.

---

## 4. Cards (evento, resumen de orden, popover de asiento)

- Fondo: `--glass-bg` + `--glass-blur` + `--glass-border`. Radio `16px`.
- **Estado seleccionado** (event card, asiento): aplica `--glow-selection`
  alrededor del borde completo, en lugar de solo cambiar el color del
  borde como antes.
- **Imágenes dentro de cards** (imagen de evento): el borde inferior de la
  imagen usa una máscara de degradado (`mask-image: linear-gradient(to
  bottom, black 70%, transparent 100%)` o superposición con
  `--glass-bg` en gradiente) para que se funda visualmente con el fondo de
  vidrio de la card, en vez de un corte abrupto.
- **Carga de imagen:**
  1. Mientras carga → placeholder con efecto shimmer (gradiente animado en
     loop, calmado, sin sensación de urgencia — ver principios de
     animación en sección 10).
  2. Al terminar de cargar → `opacity 0 → 1` con transición suave
     (~300–400ms), nunca aparición instantánea.
- Popover de asiento: mismo tratamiento de vidrio, radio `16px`, aparece
  con fade + leve desplazamiento (ver 10.2).

---

## 5. Sidebar

- Fondo: `--glass-bg` + `--glass-blur` sobre el fondo de la app (deja
  intuir lo que hay detrás). Radio de esquina no aplica (panel de borde a
  borde).
- **Reorganización en grupos** (de arriba hacia abajo):
  1. **Marca** (fija arriba) — `TF-icon.png` + wordmark "TicketFlow".
  2. **Navegación activa hoy** — Comprar tickets, Mis tickets. Buen
     espaciado entre ítems, sin separador interno.
  3. *(separador sutil — ver 5.1)*
  4. **Navegación futura** — Explorar, Favoritos. Agrupados, atenuados
     visualmente como conjunto (opacidad reducida, ej. `0.55`, badge
     "Soon" existente se mantiene).
  5. *(separador marcado — ver 5.1)*
  6. **Cuenta de usuario** — avatar, nombre, correo, botón Logout.

### 5.1 Separadores

- Entre navegación activa y futura: línea muy sutil
  (`1px solid rgba(236, 239, 244, 0.06)`).
- Antes de la sección de cuenta: división más marcada
  (`1px solid var(--glass-border)` con algo más de espaciado vertical
  alrededor), porque ahí cambia el contexto (de navegación a identidad del
  usuario).
- Dentro de un mismo grupo no hay separador, solo espaciado.

### 5.2 Ítem de navegación activo

- Mantiene el borde izquierdo en `--color-aurora-orange` ya definido en
  Context.md 5.3.
- **Se añade** un fondo ligeramente más presente detrás del ítem
  (`rgba(236, 239, 244, 0.06)` o equivalente sobre el vidrio), para que el
  estado activo no dependa solo del borde de color.

---

## 6. Formularios (login, tus datos, pago)

- Inputs: `--glass-bg` + `--glass-blur` + `--glass-border`. Radio `12px`
  (más redondeado que el estándar anterior de `4px`).
- **Foco:** aparece `--glow-focus` alrededor del campo, en vez de solo
  cambiar el color del borde.
- **Labels:** texto en mayúsculas, `letter-spacing` ampliado (ej. `0.06em`),
  tamaño menor al texto normal del formulario (ej. `0.75rem` vs `0.875rem`
  del body).

---

## 7. Toasts y error de pago rechazado

### 7.1 Toasts flotantes (403, 500, y demás casos globales de 7.1 de Context.md)

- Vidrio esmerilado (`--glass-bg` + `--glass-blur` + `--glass-border`),
  radio `16px`.
- Acento de color grueso al costado izquierdo (ej. `4px` de ancho, color
  sólido) según el estado:
  - Éxito → `--color-aurora-green`
  - Advertencia → `--color-aurora-yellow`
  - Error → `--color-aurora-red`
- Resplandor sutil alrededor, del mismo color que el acento (misma
  mecánica que `--glow-selection`/`--glow-focus` pero con el color del
  estado correspondiente).
- **Entrada:** deslizamiento + fade-in, suave (~300ms).
- **Salida automática:** tras unos segundos, con animación más rápida que
  la de entrada (~150ms).
- **Cierre manual:** el usuario puede cerrarlo antes con un botón de cerrar
  visible en el toast.

### 7.2 Excepción — pago rechazado (`PAYMENT_DECLINED`, 402)

- **No es un toast flotante.** Se muestra como un mensaje **integrado en
  el formulario de pago** (Paso 4), anclado cerca del botón de pagar.
- Mismo tratamiento visual que un toast de error (vidrio + acento lateral
  rojo + glow sutil), pero posicionado inline dentro del layout del
  formulario, no flotando en una esquina de la pantalla.
- Este es el único caso de error que se maneja localmente en el
  componente de pago (ya establecido en Context.md 7.1) — aquí solo se
  define su tratamiento visual.

---

## 8. Home (`/home`) — minimalista

La pantalla de Home se simplifica a únicamente:

1. Saludo de bienvenida con el nombre del usuario autenticado (las dos
   líneas de texto ya existentes: bienvenida + instrucción de continuar).
2. `Home.png` como elemento gráfico principal de la pantalla.

**Explícitamente fuera de esta pantalla:** resúmenes de actividad,
promociones, descuentos, carruseles, o cualquier contenido adicional.

---

## 9. Footer

- Bloque con su propio fondo de vidrio esmerilado sutil (`--glass-bg` con
  opacidad algo menor que cards, ej. `0.4`), separado del contenido de
  arriba por una división suave (`1px solid var(--glass-border)`).
- Texto legal de copyright con menor peso visual (color `--color-snow-1`
  en vez de `--color-snow-3`, tamaño reducido) frente a los elementos de
  marca.
- Íconos de redes sociales: tratamiento circular de vidrio esmerilado
  (mismo lenguaje que otros elementos flotantes — avatar, popover),
  **decorativos** (sin destino real / `href="#"`), con reacción clara en
  hover (ej. aumento de opacidad de fondo + leve `scale`).
- El footer se muestra **siempre visible**, con la misma presencia en
  todas las pantallas, incluido el flujo de compra activo (`/buy`) — no se
  reduce ni se oculta ahí.

---

## 10. Tabla de Mis Reservaciones (`/bookings`)

- El contenedor completo de la tabla (header y filas) adopta fondo de
  vidrio esmerilado (`--glass-bg-strong` + `--glass-blur` +
  `--glass-border`) — más opaco que las cards para no comprometer la
  legibilidad de datos densos.
- Barra de filtros: mismo tratamiento de inputs en vidrio (sección 6).
- Status badges: mantienen los colores aurora ya definidos en Context.md
  5.5. **Al cancelar una reservación**, el cambio de color del badge se
  anima como transición (`transition` de color/fondo, ~250–300ms), no como
  cambio instantáneo.
- Paginación: **nunca** se anima el reordenamiento de filas al cambiar de
  página — el cambio de contenido entre páginas es instantáneo.

---

## 11. Animaciones — principios generales

Todo se implementa con **CSS nativo** (`transition`, `@keyframes`,
`transform`) — sin librerías de animación externas.

| Momento | Comportamiento |
|---|---|
| Respuesta a clic (botones) | Casi instantánea pero perceptible (`scale(0.96)`, ~80ms) |
| Cambios de estado (selección, foco) | Rápidos pero suaves (~150–300ms) |
| Transición entre pasos del stepper de compra | Direccional y coherente: avanzar entra desde la derecha, retroceder entra desde la izquierda |
| Shimmer (carga de imágenes) | En loop, calmado, sin sensación de urgencia |
| Confirmación de compra exitosa | Momento protagonista, una sola vez, nunca repetitivo |
| Ícono de éxito (confirmación) | Se anima "dibujándose" (`stroke-dasharray`/`stroke-dashoffset` sobre SVG), no aparece estático de golpe |
| Progreso del stepper | Se anima al avanzar (transición de ancho/posición del indicador), nunca salta de golpe |
| Badge de status al cancelar (tabla bookings) | Transición de color, no cambio instantáneo (ver sección 10) |
| Reordenamiento de filas en tablas paginadas | **Nunca** se anima |

### 11.1 Confeti de confirmación de compra

- Se dispara **una sola vez** al llegar al Paso 5 (Confirmation).
- Duración total: entre **2 y 3 segundos**.
- Colores: exclusivamente los aurora ya existentes en la paleta
  (`--color-aurora-orange`, `--color-aurora-red`, `--color-aurora-yellow`,
  `--color-aurora-green`, `--color-aurora-purple`).
- Movimiento natural: caída con balanceo lateral, rotación y desvanecimiento
  progresivo — implementado con `@keyframes` nativos (transform + opacity),
  sin librerías externas de confeti.
- **Siempre detrás del contenido principal** (`z-index` inferior al
  contenido) — nunca debe tapar el número de reservación, el resumen ni
  los botones de la pantalla de confirmación.

---

## 12. Próximo paso

Esta especificación documenta el lenguaje visual — no implementa código.
El siguiente paso es invocar a **`@developer`** para que implemente estos
cambios sobre los componentes existentes.
