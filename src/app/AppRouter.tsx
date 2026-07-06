import { Navigate, Route, Routes } from 'react-router-dom'
import LoginPage from '../features/auth/components/LoginPage'
import HomePage from '../features/home/components/HomePage'
import HomeWelcome from '../features/home/components/HomeWelcome'
import PurchasePage from '../features/purchase/components/PurchasePage'
import BookingsPage from '../features/bookings/components/BookingsPage'
import ProtectedRoute from '../shared/layout/ProtectedRoute'

/**
 * Definición de rutas de la aplicación (Context.md §5.1, SpecLayout.md §4).
 *
 * `/home`, `/buy` y `/bookings` comparten el layout persistente definido en
 * `HomePage` (sidebar/nav inferior, SpecLayout.md §2) — se navega entre
 * ellas SIN perder el sidebar de vista. Para lograrlo se usa el patrón
 * oficial de "Layout Route" de react-router-dom v7 (Route padre sin
 * `path`, solo `element`): un `path` absoluto anidado bajo otro `path`
 * (ej. `<Route path="/home"><Route path="/buy" /></Route>`, tal como lo
 * ilustra SpecLayout.md §4 de forma agnóstica de framework) no es válido en
 * react-router-dom v7 — un hijo con path absoluto debe empezar con el path
 * combinado de todos sus padres, y `/buy` no empieza con `/home`. La Route
 * padre sin `path` logra el mismo resultado (layout compartido vía
 * `<Outlet />`) sin introducir el prefijo `/home` en las URLs de `/buy` y
 * `/bookings`, que deben mantenerse tal cual (criterios de aceptación
 * TF-4).
 *
 * El guard (`ProtectedRoute`, ya implementado — no se duplica ni se le
 * añade lógica de perfil) envuelve la Route padre una única vez: como las
 * tres rutas hijas (`/home`, `/buy`, `/bookings`) solo pueden renderizarse
 * a través de ese mismo árbol, las tres siguen protegidas
 * (SpecLayout.md §4: "Cada una de las tres sigue protegida por
 * ProtectedRoute").
 */
function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        element={
          <ProtectedRoute>
            <HomePage />
          </ProtectedRoute>
        }
      >
        <Route path="/home" element={<HomeWelcome />} />
        <Route path="/buy" element={<PurchasePage />} />
        <Route path="/bookings" element={<BookingsPage />} />
      </Route>

      <Route path="/" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

export default AppRouter
