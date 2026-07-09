/**
 * Pantalla de Login (/login) — SpecAuth.md §1, §2.
 *
 * Componente de UI puro: toda la regla de negocio (validación local,
 * llamada a POST /auth/login, manejo de éxito/error) vive en el hook
 * `useLoginForm`.
 */
import { useState } from 'react'
import { Mail, Lock, Eye, EyeOff, LogIn, UserPlus, KeyRound } from 'lucide-react'
import { useLoginForm } from '../hooks/useLoginForm'
import tfIcon from '../../../assets/images/TF-icon.png'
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
        <h1 className="login-logo">
          <img src={tfIcon} className="login-logo-icon" alt="" aria-hidden="true" />
          <span className="login-logo-text">TicketFlow</span>
        </h1>

        <form
          className="login-form"
          onSubmit={onSubmit}
          noValidate
          data-testid="login-form"
        >
          <div className="login-field">
            <label htmlFor="email">Email</label>
            <div className="login-input-wrapper">
              <Mail className="login-input-icon" aria-hidden="true" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                aria-invalid={Boolean(errors.email)}
                data-testid="login-email-input"
                {...register('email')}
              />
            </div>
            {errors.email && (
              <span className="login-field-error">{errors.email.message}</span>
            )}
          </div>

          <div className="login-field">
            <label htmlFor="password">Password</label>
            <div className="login-password-wrapper">
              <div className="login-input-wrapper">
                <Lock className="login-input-icon" aria-hidden="true" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  aria-invalid={Boolean(errors.password)}
                  data-testid="login-password-input"
                  {...register('password')}
                />
              </div>
              <button
                type="button"
                className="login-password-toggle"
                onClick={togglePasswordVisibility}
                aria-label={
                  showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                }
                data-testid="login-password-toggle-button"
              >
                {showPassword ? (
                  <EyeOff aria-hidden="true" />
                ) : (
                  <Eye aria-hidden="true" />
                )}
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
            className="login-submit btn-primary"
            disabled={isSubmitting}
            data-testid="login-submit-button"
          >
            <LogIn aria-hidden="true" />
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="login-divider" />

        <div className="login-secondary-actions">
          <button
            type="button"
            className="login-disabled-action"
            disabled
            data-testid="login-create-account-button"
          >
            <UserPlus aria-hidden="true" />
            Create account
          </button>
          <button
            type="button"
            className="login-disabled-link"
            disabled
            data-testid="login-forgot-password-button"
          >
            <KeyRound aria-hidden="true" />
            Forgot your password?
          </button>
        </div>
      </div>
    </div>
  )
}

export default LoginPage
