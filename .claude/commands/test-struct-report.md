Necesito que analices este proyecto y generes unatabla de mapeo de componentes para automatización de tests con Cypress.

CONTEXTO DEL FLUJO A TESTEAR (para que sepas qué priorizar):
1. Login con usuario válido e inválido, logout
2. Pantalla de bookings: ver listado, cancelar una reserva, verificar que
   desaparece/cambia de estado
3. Flujo de compra completo (selección de evento → datos → selección de
   asiento → pago) — comprar un boleto exitosamente
4. Verificar que el asiento comprado queda ocupado y el booking aparece en
   la tabla
5. Repetir compra donde el pago sea rechazado, verificar mensaje de error
6. Logout.

INSTRUCCIONES:
Recorre el código fuente (rutas, componentes, servicios) y genera UNA TABLA
en Markdown con estas columnas:

| Pantalla | Componente | Selector/ID | Tipo | Condición de habilitación/visibilidad | Endpoint HTTP asociado | Notas |

Reglas:
- Incluye TODOS los componentes interactivos de las pantallas /login, /home,
  /buy (sus 5 pasos) y /bookings, aunque no se toquen en el flujo de arriba
  (mejor tener de más que de menos).
- Si un elemento se repite (asientos del mapa, filas de la tabla de
  bookings), NO lo enumeres uno por uno: dame el patrón del selector
  (ej. data-testid="seat-{row}-{col}").
- Para botones/inputs condicionales (ej. "Next" deshabilitado sin selección,
  botón "Cancelar" solo visible si status es confirmed/pending), especifica
  la condición exacta en texto.
- Incluye modales, toasts y mensajes inline (error de login, error de pago,
  confirmación de cancelación) como filas propias.
- En "Endpoint HTTP asociado", indica qué llamada dispara cada acción
  (ej. botón de pago → POST /payment/process → POST /bookings).
- Si no encuentras data-testid ni atributos accesibles claros para un
  componente, indícalo como "sin selector estable" en Notas — no inventes
  uno que no exista en el código.

Entrega solo la tabla en Markdown, sin explicación adicional antes o después.