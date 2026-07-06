import { BrowserRouter } from 'react-router-dom'
import AppRouter from './AppRouter'
import { AuthProvider } from './providers/AuthProvider'
import '../styles/tokens.css'
import '../styles/global.css'

/**
 * Bootstrap de la aplicación (SpecProject.md §2 — src/app/App.tsx).
 * Configura el router y monta las rutas definidas en AppRouter.
 *
 * `AuthProvider` (slice `auth`, SpecState.md §2) envuelve todo el árbol
 * para que tanto el sidebar de Home como el flujo de logout puedan
 * consumir `useAuth()`.
 */
function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRouter />
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
