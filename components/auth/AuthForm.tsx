'use client'

import { useId, useState, type ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { useEarlyInput } from '@/lib/hooks/useEarlyInput'

/** The card of the password pages, in the look of the sign-in page. */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="card" style={{ width: '100%', maxWidth: 440, padding: 32, boxShadow: 'var(--shadow-lg)' }}>
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em', margin: '0 0 8px', color: 'var(--text)' }}>{title}</h1>
        {subtitle && <p style={{ fontSize: 14, lineHeight: 1.5, color: 'var(--text-2)', margin: 0, overflowWrap: 'anywhere' }}>{subtitle}</p>}
      </div>
      {children}
    </div>
  )
}

export function AuthField({ label, type, value, onChange, autoComplete, placeholder }: {
  label: string; type: 'email' | 'password'; value: string; onChange: (value: string) => void
  autoComplete: string; placeholder?: string
}) {
  const { t } = useLanguage()
  const id = useId()
  const [shown, setShown] = useState(false)
  const inputRef = useEarlyInput(onChange)
  const secret = type === 'password'

  return (
    <div>
      <label htmlFor={id} style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-2)', marginBottom: 6 }}>{label}</label>
      <div style={{ position: 'relative' }}>
        <input ref={inputRef} id={id} type={secret && shown ? 'text' : type} value={value} onChange={e => onChange(e.target.value)} required
          autoComplete={autoComplete} placeholder={placeholder}
          className="border border-[var(--border-strong)] focus:border-[var(--accent)]"
          style={{ width: '100%', padding: secret ? '11px 46px 11px 14px' : '11px 14px', borderRadius: 8, fontSize: 16, background: 'var(--bg-elev)', color: 'var(--text)', outline: 'none', boxSizing: 'border-box' }} />
        {secret && (
          <button type="button" onClick={() => setShown(s => !s)} aria-label={t(shown ? 'auth.hidePassword' : 'auth.showPassword')}
            style={{ position: 'absolute', right: 0, top: 0, height: '100%', width: 44, display: 'grid', placeItems: 'center', color: 'var(--text-3)', background: 'none', border: 'none', cursor: 'pointer' }}>
            {shown ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>
    </div>
  )
}

export function AuthError({ children }: { children: ReactNode }) {
  return (
    <div role="alert" style={{ padding: '12px 14px', borderRadius: 10, background: 'color-mix(in srgb, var(--danger) 12%, transparent)', border: '1px solid color-mix(in srgb, var(--danger) 30%, transparent)', fontSize: 13, color: 'var(--danger)' }}>
      {children}
    </div>
  )
}

export const authButton = {
  display: 'block', width: '100%', padding: 12, borderRadius: 'var(--radius-btn)', fontSize: 14, fontWeight: 700, textAlign: 'center',
  background: 'var(--accent)', color: 'var(--accent-fg)', border: 'none', cursor: 'pointer', textDecoration: 'none', boxSizing: 'border-box',
} as const

export const authLink = { color: 'var(--accent)', fontWeight: 600 } as const
