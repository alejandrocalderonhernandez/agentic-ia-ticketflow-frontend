/**
 * Paso 2 del Purchase Flow — Tus Datos (SpecPurchase.md §1, §3, §5).
 *
 * Componente de UI puro: toda la regla de negocio (prellenado desde
 * `auth.user`, fallback a `GET /users/me`, validación de obligatoriedad,
 * mutación de `contactDetails`) vive en el hook `useContactDetailsForm`.
 */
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

      <form onSubmit={onSubmit} noValidate>
        <div className="contact-field">
          <label htmlFor="name">First name</label>
          <input
            id="name"
            autoComplete="given-name"
            aria-invalid={Boolean(errors.name)}
            {...register('name')}
          />
          {errors.name && (
            <span className="contact-field-error">{errors.name.message}</span>
          )}
        </div>

        <div className="contact-field">
          <label htmlFor="lastname">Last name</label>
          <input
            id="lastname"
            autoComplete="family-name"
            aria-invalid={Boolean(errors.lastname)}
            {...register('lastname')}
          />
          {errors.lastname && (
            <span className="contact-field-error">
              {errors.lastname.message}
            </span>
          )}
        </div>

        <div className="contact-field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            {...register('email')}
          />
          {errors.email && (
            <span className="contact-field-error">
              {errors.email.message}
            </span>
          )}
        </div>

        <div className="contact-field">
          <label htmlFor="phone">Phone</label>
          <input
            id="phone"
            type="tel"
            autoComplete="tel"
            aria-invalid={Boolean(errors.phone)}
            {...register('phone')}
          />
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
          >
            Back
          </button>
          <button
            type="submit"
            className="purchase-next-button"
            disabled={isSubmitting}
          >
            Next
          </button>
        </div>
      </form>
    </section>
  )
}

export default ContactDetailsForm
