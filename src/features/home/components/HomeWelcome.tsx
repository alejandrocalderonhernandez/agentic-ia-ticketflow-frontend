/**
 * Contenido de `/home` cuando no hay ninguna sub-ruta seleccionada.
 *
 * SpecLayout.md §6 señala esto como un pendiente sin resolver en el Spec
 * ("no se documenta un estado vacío o de bienvenida para ese caso"). Sin
 * especificación adicional, se implementa un placeholder visual mínimo
 * (sin lógica de negocio) que invita a usar el menú.
 *
 * SpecUI.md §8: Home se simplifica a únicamente el saludo (con el nombre
 * del usuario autenticado, ya disponible en `auth.user` vía `useAuth()` —
 * no se agrega ningún fetch nuevo) + `Home.png` como elemento gráfico
 * principal. Ningún otro contenido (resúmenes, promos, carruseles) se
 * agrega aquí.
 *
 * `Home.png` se aplica como capa de fondo de baja opacidad (mismo criterio
 * que `BG.png` en `/buy` y `/bookings`, SpecUI.md §2) vía CSS
 * (`.home-welcome::before`), no como un `<img>` recortado en una tarjeta —
 * así se funde con el fondo general en vez de leerse como un recuadro con
 * bordes duros.
 */
import { useAuth } from '../../../app/providers/AuthProvider'
import './HomeWelcome.css'

function HomeWelcome() {
  const { user } = useAuth()

  return (
    <div className="home-welcome">
      <div className="home-welcome-text">
        <h1>
          Bienvenido
          {user && (
            <>
              , <span className="home-welcome-name">{user.name}</span>
            </>
          )}
        </h1>
        <p>Selecciona una opción del menú para continuar.</p>
      </div>
    </div>
  )
}

export default HomeWelcome
