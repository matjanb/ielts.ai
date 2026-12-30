import type { ButtonHTMLAttributes, ReactNode } from 'react'
import Link from 'next/link'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'outline'
  size?: 'sm' | 'md' | 'lg'
  href?: string
  children: ReactNode
  loading?: boolean
}

const variants = {
  primary:   'btn-primary font-semibold',
  secondary: 'bg-[var(--bg-soft)] text-[var(--text)] hover:bg-[var(--border)]',
  ghost:     'text-[var(--text-2)] hover:text-[var(--text)] hover:bg-[var(--bg-soft)]',
  outline:   'border border-[var(--border-strong)] text-[var(--text-2)] hover:border-[var(--accent)] hover:text-[var(--accent)]',
}

const sizes = {
  sm: 'px-4 py-2 text-sm rounded-full',
  md: 'px-5 py-2.5 text-sm rounded-full',
  lg: 'px-7 py-3.5 text-base rounded-full',
}

export function Button({
  variant = 'primary',
  size = 'md',
  href,
  children,
  loading,
  className = '',
  disabled,
  ...props
}: ButtonProps) {
  const base = `inline-flex items-center justify-center gap-2 font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`

  if (href) {
    return (
      <Link href={href} className={base}>
        {children}
      </Link>
    )
  }

  return (
    <button disabled={disabled || loading} className={base} {...props}>
      {loading ? <span className="is-wait">{children}</span> : children}
    </button>
  )
}
