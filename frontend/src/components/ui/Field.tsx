import clsx from 'clsx'
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'

const controlClass = (error?: string) =>
  clsx(
    'block w-full rounded-xl border bg-white px-3.5 py-2.5 text-base shadow-xs placeholder:text-stone-400 sm:text-sm',
    'transition-[border-color,box-shadow] duration-150',
    'focus:outline-none focus:ring-2 disabled:bg-stone-100',
    error ? 'border-red-400 focus:ring-red-200' : 'border-stone-300 focus:border-ink focus:ring-gold/60',
  )

interface FieldWrapperProps {
  id: string
  label?: string
  error?: string
  hint?: ReactNode
  children: ReactNode
  className?: string
}

function FieldWrapper({ id, label, error, hint, children, className }: FieldWrapperProps) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1 block text-sm font-medium text-stone-700">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-600">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>
      )}
    </div>
  )
}

interface CommonProps {
  label?: string
  error?: string
  hint?: ReactNode
  wrapperClassName?: string
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & CommonProps>(
  ({ label, error, hint, wrapperClassName, className, id, ...props }, ref) => {
    const generated = useId()
    const inputId = id ?? generated
    return (
      <FieldWrapper id={inputId} label={label} error={error} hint={hint} className={wrapperClassName}>
        <input
          ref={ref}
          id={inputId}
          aria-invalid={!!error}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={clsx(controlClass(error), className)}
          {...props}
        />
      </FieldWrapper>
    )
  },
)

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & CommonProps>(
  ({ label, error, hint, wrapperClassName, className, id, ...props }, ref) => {
    const generated = useId()
    const inputId = id ?? generated
    return (
      <FieldWrapper id={inputId} label={label} error={error} hint={hint} className={wrapperClassName}>
        <textarea ref={ref} id={inputId} aria-invalid={!!error} className={clsx(controlClass(error), className)} rows={3} {...props} />
      </FieldWrapper>
    )
  },
)

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & CommonProps>(
  ({ label, error, hint, wrapperClassName, className, id, children, ...props }, ref) => {
    const generated = useId()
    const inputId = id ?? generated
    return (
      <FieldWrapper id={inputId} label={label} error={error} hint={hint} className={wrapperClassName}>
        <select ref={ref} id={inputId} aria-invalid={!!error} className={clsx(controlClass(error), 'select pr-10', className)} {...props}>
          {children}
        </select>
      </FieldWrapper>
    )
  },
)
