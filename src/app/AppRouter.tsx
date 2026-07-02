import { Navigate, Route, Routes } from 'react-router-dom'
import LoginPage from '../features/auth/components/LoginPage'
import HomePage from '../features/home/components/HomePage'
import PurchasePage from '../features/purchase/components/PurchasePage'
import BookingsPage from '../features/bookings/components/BookingsPage'
import ProtectedRoute from '../shared/layout/ProtectedRoute'

/**
 * Definición de rutas de la aplicación (Context.md §5.1):
 * /login, /home, /buy, /bookings.
 */
function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/home"
        element={
          <ProtectedRoute>
            <HomePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/buy"
        element={
          <ProtectedRoute>
            <PurchasePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/bookings"
        element={
          <ProtectedRoute>
            <BookingsPage />
          </ProtectedRoute>
        }
      />
      <Route path="/" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

export default AppRouter
