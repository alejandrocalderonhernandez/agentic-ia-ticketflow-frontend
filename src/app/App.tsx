import { BrowserRouter } from 'react-router-dom'
import AppRouter from './AppRouter'
import '../styles/tokens.css'
import '../styles/global.css'

/**
 * Bootstrap de la aplicación (SpecProject.md §2 — src/app/App.tsx).
 * Configura el router y monta las rutas definidas en AppRouter.
 */
function App() {
  return (
    <BrowserRouter>
      <AppRouter />
    </BrowserRouter>
  )
}

export default App
