import { BrowserRouter } from 'react-router-dom'
import AppRouter from './AppRouter'
import { AuthProvider } from './providers/AuthProvider'
import { AppToaster } from '../shared/components/Toast'
import '../styles/tokens.css'
import '../styles/global.css'

/**
 * Bootstrap de la aplicación (SpecProject.md §2 — src/app/App.tsx).
 * Configura el router y monta las rutas definidas en AppRouter.
 *
 * `AuthProvider` (slice `auth`, SpecState.md §2) envuelve todo el árbol
 * para que tanto el sidebar de Home como el flujo de logout puedan
 * consumir `useAuth()`.
 *
 * `AppToaster` (FIX-2) se monta una única vez aquí — cualquier
 * `showToast.success/error` en el árbol renderiza sobre este mismo nodo.
 */
function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRouter />
      </BrowserRouter>
      <AppToaster />
    </AuthProvider>
  )
}

export default App
