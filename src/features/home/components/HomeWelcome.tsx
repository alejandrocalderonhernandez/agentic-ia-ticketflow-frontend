/**
 * Contenido de `/home` cuando no hay ninguna sub-ruta seleccionada.
 *
 * SpecLayout.md §6 señala esto como un pendiente sin resolver en el Spec
 * ("no se documenta un estado vacío o de bienvenida para ese caso"). Sin
 * especificación adicional, se implementa un placeholder visual mínimo
 * (sin lógica de negocio) que invita a usar el menú.
 */
import './HomeWelcome.css'

function HomeWelcome() {
  return (
    <div className="home-welcome">
      <h1>Bienvenido a TicketFlow</h1>
      <p>Selecciona una opción del menú para continuar.</p>
    </div>
  )
}

export default HomeWelcome
