/**
 * Paso 2 del Purchase Flow — Tus Datos (SpecPurchase.md §1, §3, §5).
 *
 * Componente de UI puro: toda la regla de negocio (prellenado desde
 * `auth.user`, fallback a `GET /users/me`, validación de obligatoriedad,
 * mutación de `contactDetails`) vive en el hook `useContactDetailsForm`.
 */
import { User, Mail, Phone, ChevronLeft, ChevronRight } from 'lucide-react'
import { useContactDetailsForm } from '../hooks/useContactDetailsForm'
import './ContactDetailsForm.css'

interface ContactDetailsFormProps {
  onBack: () => void
  onNext: () => void
}

function ContactDetailsForm({ onBack, onNext }: ContactDetailsFormProps) {
  const { register, errors, isSubmitting, isSubmitSuccessful, onSubmit } =
    useContactDetailsForm({ onNext })

  return (
    <section className="contact-details-form">
      <h2>Tus datos</h2>
      <p className="contact-details-hint">
        Revisa tus datos de contacto — puedes corregirlos antes de continuar.
      </p>

      <form onSubmit={onSubmit} noValidate data-testid="contact-details-form">
        <div className="contact-field">
          <label htmlFor="name">First name</label>
          <div className="contact-input-wrapper">
            <User className="contact-input-icon" aria-hidden="true" />
            <input
              id="name"
              autoComplete="given-name"
              aria-invalid={Boolean(errors.name)}
              data-testid="contact-name-input"
              {...register('name')}
            />
          </div>
          {errors.name && (
            <span className="contact-field-error">{errors.name.message}</span>
          )}
        </div>

        <div className="contact-field">
          <label htmlFor="lastname">Last name</label>
          <div className="contact-input-wrapper">
            <User className="contact-input-icon" aria-hidden="true" />
            <input
              id="lastname"
              autoComplete="family-name"
              aria-invalid={Boolean(errors.lastname)}
              data-testid="contact-lastname-input"
              {...register('lastname')}
            />
          </div>
          {errors.lastname && (
            <span className="contact-field-error">
              {errors.lastname.message}
            </span>
          )}
        </div>

        <div className="contact-field">
          <label htmlFor="email">Email</label>
          <div className="contact-input-wrapper">
            <Mail className="contact-input-icon" aria-hidden="true" />
            <input
              id="email"
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              data-testid="contact-email-input"
              {...register('email')}
            />
          </div>
          {errors.email && (
            <span className="contact-field-error">
              {errors.email.message}
            </span>
          )}
        </div>

        <div className="contact-field">
          <label htmlFor="phone">Phone</label>
          <div className="contact-input-wrapper">
            <Phone className="contact-input-icon" aria-hidden="true" />
            <input
              id="phone"
              type="tel"
              autoComplete="tel"
              aria-invalid={Boolean(errors.phone)}
              data-testid="contact-phone-input"
              {...register('phone')}
            />
          </div>
          {errors.phone && (
            <span className="contact-field-error">
              {errors.phone.message}
            </span>
          )}
        </div>

        {isSubmitSuccessful && (
          <p role="status" className="contact-details-success">
            Datos de contacto guardados.
          </p>
        )}

        <div className="purchase-step-actions">
          <button
            type="button"
            className="purchase-back-button"
            onClick={onBack}
            data-testid="contact-details-back-button"
          >
            <ChevronLeft aria-hidden="true" />
            Back
          </button>
          <button
            type="submit"
            className="purchase-next-button btn-primary"
            disabled={isSubmitting}
            data-testid="contact-details-next-button"
          >
            Next
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
      </form>
    </section>
  )
}

export default ContactDetailsForm
