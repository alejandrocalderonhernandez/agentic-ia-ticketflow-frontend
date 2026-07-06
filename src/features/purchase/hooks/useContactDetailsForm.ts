/**
 * Hook de formulario del Paso 2 — Tus Datos (SpecPurchase.md §3, §5).
 *
 * Encapsula toda la regla de negocio del paso: prellenado desde
 * `auth.user` (poblado por `useCurrentUserProfile` al montar `/home`,
 * TF-4 — evita repetir el fetch a `GET /users/me`, SpecPurchase.md §5),
 * fallback a `getCurrentUser()` solo si `auth.user` es `null`, validación
 * local (Zod, los 4 campos obligatorios) y la mutación de salida del
 * Paso 2 (`contactDetails`). El componente de UI (`ContactDetailsForm`)
 * no debe contener ninguna de estas reglas.
 */
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useAuth } from '../../../app/providers/AuthProvider'
import { getCurrentUser } from '../../../api/endpoints/usersApi'
import { usePurchase } from '../providers/PurchaseProvider'
import { contactDetailsSchema } from '../../../schemas/user.schema'
import type { ContactDetails } from '../../../schemas/user.schema'

const EMPTY_CONTACT_DETAILS: ContactDetails = {
  name: '',
  lastname: '',
  email: '',
  phone: '',
}

interface UseContactDetailsFormParams {
  onNext: () => void
}

export function useContactDetailsForm({ onNext }: UseContactDetailsFormParams) {
  const { user } = useAuth()
  const { contactDetails, setContactDetails } = usePurchase()

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm<ContactDetails>({
    resolver: zodResolver(contactDetailsSchema),
    defaultValues: contactDetails ?? EMPTY_CONTACT_DETAILS,
  })

  useEffect(() => {
    // Si el usuario ya completó este paso antes y volvió (Paso 1 <- Paso 2),
    // no se sobreescriben las correcciones ya hechas en el slice `purchase`.
    if (contactDetails) {
      return
    }

    if (user) {
      reset({
        name: user.name,
        lastname: user.lastname,
        email: user.email,
        phone: user.phone,
      })
      return
    }

    // Fallback (SpecPurchase.md §5): solo si auth.user es null (caso borde).
    let isCancelled = false

    async function fetchFallbackUser() {
      try {
        const currentUser = await getCurrentUser()
        if (!isCancelled) {
          reset({
            name: currentUser.name,
            lastname: currentUser.lastname,
            email: currentUser.email,
            phone: currentUser.phone,
          })
        }
      } catch {
        // Sin fuente de prellenado disponible: el usuario completa los
        // campos manualmente; la validación de obligatoriedad sigue
        // aplicando igual (SpecPurchase.md §3).
      }
    }

    fetchFallbackUser()

    return () => {
      isCancelled = true
    }
  }, [user, contactDetails, reset])

  /**
   * Submit del Paso 2. react-hook-form + zodResolver bloquean el avance
   * si algún campo está vacío (SpecPurchase.md §1, guarda de salida del
   * Paso 2). En éxito, muta `contactDetails` en el slice `purchase`.
   */
  const onSubmit = handleSubmit((values) => {
    setContactDetails(values)
    onNext()
  })

  return { register, errors, isSubmitting, isSubmitSuccessful, onSubmit }
}
