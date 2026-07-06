/**
 * Pantalla de Login (/login) — SpecAuth.md §1, §2.
 *
 * Componente de UI puro: toda la regla de negocio (validación local,
 * llamada a POST /auth/login, manejo de éxito/error) vive en el hook
 * `useLoginForm`.
 */
import { useState } from 'react'
import { useLoginForm } from '../hooks/useLoginForm'
import './LoginPage.css'

function LoginPage() {
  const [showPassword, setShowPassword] = useState(false)
  const { register, errors, isSubmitting, serverError, onSubmit } =
    useLoginForm()

  function togglePasswordVisibility() {
    setShowPassword((previous) => !previous)
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <h1 className="login-logo">TicketFlow</h1>

        <form className="login-form" onSubmit={onSubmit} noValidate>
          <div className="login-field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              {...register('email')}
            />
            {errors.email && (
              <span className="login-field-error">{errors.email.message}</span>
            )}
          </div>

          <div className="login-field">
            <label htmlFor="password">Password</label>
            <div className="login-password-wrapper">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                aria-invalid={Boolean(errors.password)}
                {...register('password')}
              />
              <button
                type="button"
                className="login-password-toggle"
                onClick={togglePasswordVisibility}
                aria-label={
                  showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                }
              >
                {showPassword ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
            {errors.password && (
              <span className="login-field-error">
                {errors.password.message}
              </span>
            )}
          </div>

          {serverError && (
            <div role="alert" className="login-server-error">
              {serverError}
            </div>
          )}

          <button
            type="submit"
            className="login-submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="login-divider" />

        <div className="login-secondary-actions">
          <button type="button" className="login-disabled-action" disabled>
            Create account
            <span className="login-todo-badge">TODO</span>
          </button>
          <button type="button" className="login-disabled-link" disabled>
            Forgot your password?
            <span className="login-todo-badge">TODO</span>
          </button>
        </div>
      </div>
    </div>
  )
}

export default LoginPage
