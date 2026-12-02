import clsx from 'clsx'
import type { ButtonHTMLAttributes } from 'react'
import { Spinner } from './Spinner'

type Variant = 'primary' | 'accent' | 'secondary' | 'danger' | 'ghost'
type Size = 'sm' | 'md'

const variants: Record<Variant, string> = {
  primary: 'sweep shadow-xs bg-ink text-white hover:shadow-lg hover:shadow-gold/30 focus-visible:outline-ink',
  accent: 'bg-gold text-ink hover:bg-white hover:shadow-lg hover:shadow-gold/30 focus-visible:outline-gold',
  secondary: 'shadow-xs bg-white text-stone-800 ring-1 ring-inset ring-stone-300 hover:ring-ink',
  danger: 'bg-[#9e3b26] text-cream hover:bg-[#82301f] focus-visible:outline-[#9e3b26]',
  ghost: 'text-stone-600 hover:bg-stone-100 hover:text-ink',
}

const sizes: Record<Size, string> = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-5 py-2.5 text-sm',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
}

export function Button({ variant = 'primary', size = 'md', loading, disabled, className, children, ...props }: ButtonProps) {
  return (
    <button
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-full font-medium select-none',
        'transition-[background-color,color,box-shadow,transform] duration-300 ease-(--ease-out-expo) active:scale-[0.97]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60',
        variants[variant],
        sizes[size],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Spinner className="size-4" />}
      {children}
    </button>
  )
}
