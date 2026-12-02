import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError, getErrorMessage } from '@/api/client'

/**
 * Map a server error onto a react-hook-form: field-level validation errors go to the
 * matching inputs; anything else is returned as a form-level message.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly string[],
): string | null {
  if (error instanceof ApiError) {
    const fieldErrors = Object.entries(error.fieldErrors).filter(([f]) => fields.includes(f))
    fieldErrors.forEach(([field, message]) => setError(field as Path<T>, { type: 'server', message }))
    if (fieldErrors.length && fieldErrors.length === Object.keys(error.fieldErrors).length) return null
    const detailField = (error.details as { field?: string } | null)?.field
    if (detailField && fields.includes(detailField)) {
      setError(detailField as Path<T>, { type: 'server', message: error.message })
      return null
    }
  }
  return getErrorMessage(error)
}
