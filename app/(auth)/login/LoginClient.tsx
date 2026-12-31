'use client'

import { Suspense, useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { signIn, signInWithGoogle, resendConfirmation } from '@/lib/services/auth'
import { safeNextPath } from '@/lib/security/nextPath'
import { useEarlyInput } from '@/lib/hooks/useEarlyInput'

// Why the student was sent back here, taken from ?error= in the address.
type UrlErrorKind = 'link' | 'other'

// Reads ?error= from the address. It sits in its own Suspense so that the form
// itself is part of the page the server sends. The text from the address is
// never shown: anyone can write an address, so a link could put any words on
// our sign-in page. Only its kind is used.
function UrlError({ onKind }: { onKind: (kind: UrlErrorKind) => void }) {
  const code = useSearchParams().get('error')
  useEffect(() => {
    if (code) onKind((code === 'link' || code === 'no_code') ? 'link' : 'other')
  }, [code, onKind])
  return null
}

/** The page the student was going to when they were asked to sign in. */
const nextPage = () => safeNextPath(new URLSearchParams(window.location.search).get('next'))

export default function LoginClient() {
  const { t } = useLanguage()
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [urlError, setUrlError] = useState<UrlErrorKind | null>(null)
  const emailRef = useEarlyInput(setEmail)
  const passwordRef = useEarlyInput(setPassword)
  // a sign-in error wins over the reason in the address
  const shownError = error || (urlError ? t(urlError === 'link' ? 'auth.errorLinkExpired' : 'auth.errorGeneric') : '')
  const [emailNotConfirmed, setEmailNotConfirmed] = useState(false)
  const [resendLoading, setResendLoading] = useState(false)
  const [resendSuccess, setResendSuccess] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setUrlError(null)
    setEmailNotConfirmed(false)
    setResendSuccess(false)
    setLoading(true)

    const { error: authError } = await signIn(email, password)

    if (authError) {
      console.error('[login] signIn error:', authError)
      setLoading(false)
      if (authError.message.toLowerCase().includes('email not confirmed')) {
        setEmailNotConfirmed(true)
      } else if (authError.message.toLowerCase().includes('invalid login credentials')) {
        setError(t('auth.errorInvalidCredentials'))
      } else {
        setError(authError.message)
      }
      return
    }

    router.replace(nextPage())
    // Keep loading=true so button stays disabled during navigation
  }

  async function handleResend() {
    setResendLoading(true)
    setResendSuccess(false)
    await resendConfirmation(email)
    setResendLoading(false)
    setResendSuccess(true)
  }

  async function handleGoogleSignIn() {
    // Google brings the student back to /auth/callback, which reads this cookie.
    document.cookie = `after_login=${encodeURIComponent(nextPage())}; path=/auth; max-age=900; samesite=lax`
    const { error: authError } = await signInWithGoogle('signin')
    if (authError) {
      console.error('[login] Google signIn error:', authError)
      setError(authError.message)
    }
    // On success, Google OAuth redirects the browser — no manual navigation needed
  }

  return (
    <div style={{ width: '100%', maxWidth: 440 }}>
      <Suspense fallback={null}><UrlError onKind={setUrlError} /></Suspense>
      <div className="card" style={{ padding: 32, boxShadow: 'var(--shadow-lg)' }}>

        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em', margin: '0 0 8px', color: 'var(--text)' }}>
            {t('auth.loginTitle')}
          </h1>
          <p style={{ fontSize: 14, color: 'var(--text-2)', margin: 0 }}>
            {t('auth.loginSubtitle')}
          </p>
        </div>

        {/* Google button */}
        <button onClick={handleGoogleSignIn} disabled={loading} style={{
          width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
          padding: '11px 16px', borderRadius: 'var(--radius-btn)', fontSize: 13, fontWeight: 600,
          border: '1px solid var(--border-strong)', background: 'var(--bg-elev)', color: 'var(--text)',
          cursor: 'pointer', marginBottom: 20, opacity: loading ? 0.6 : 1, transition: 'background .15s',
        }}
        onMouseEnter={e => (e.currentTarget.style.background = 'var(--bg-soft)')}
        onMouseLeave={e => (e.currentTarget.style.background = 'var(--bg-elev)')}
        >
          <svg style={{ width: 16, height: 16 }} viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          {t('auth.googleBtn')}
        </button>

        {/* Divider */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <div style={{ flex: 1, height: 1, background: 'var(--border)' }}/>
          <span style={{ fontSize: 12, color: 'var(--text-3)' }}>{t('auth.orContinueWith')}</span>
          <div style={{ flex: 1, height: 1, background: 'var(--border)' }}/>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {shownError && (
            <div role="alert" style={{ padding: '12px 14px', borderRadius: 10, background: 'color-mix(in srgb, var(--danger) 12%, transparent)', border: '1px solid color-mix(in srgb, var(--danger) 30%, transparent)', fontSize: 13, color: 'var(--danger)' }}>
              {shownError}
            </div>
          )}

          {emailNotConfirmed && (
            <div role="alert" style={{ padding: '12px 14px', borderRadius: 10, background: 'color-mix(in srgb, var(--warn) 12%, transparent)', border: '1px solid color-mix(in srgb, var(--warn) 30%, transparent)', fontSize: 13, color: 'var(--warn)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <p style={{ margin: 0 }}>{t('auth.errorEmailNotConfirmed')}</p>
              {resendSuccess ? (
                <p role="status" style={{ margin: 0, color: 'var(--accent)' }}>{t('auth.resendEmailSent')}</p>
              ) : (
                <button type="button" onClick={handleResend} disabled={resendLoading} style={{ background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline', fontSize: 13, color: 'inherit', opacity: resendLoading ? 0.6 : 1 }}>
                  {resendLoading ? t('auth.resendEmailLoading') : t('auth.resendEmail')}
                </button>
              )}
            </div>
          )}

          <div>
            <label htmlFor="login-email" style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-3)', letterSpacing: '0.06em', marginBottom: 6 }}>
              {t('auth.emailLabel').toUpperCase()}
            </label>
            <input id="login-email" autoComplete="email" ref={emailRef} type="email" value={email} onChange={e => setEmail(e.target.value)} required
              placeholder="you@example.com"
              style={{ width: '100%', padding: '11px 14px', borderRadius: 8, fontSize: 14, border: '1px solid var(--border-strong)', background: 'var(--bg-elev)', color: 'var(--text)', outline: 'none', boxSizing: 'border-box' }}
              onFocus={e => (e.currentTarget.style.borderColor = 'var(--accent)')}
              onBlur={e => (e.currentTarget.style.borderColor = 'var(--border-strong)')}
            />
          </div>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <label htmlFor="login-password" style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-3)', letterSpacing: '0.06em' }}>
                {t('auth.passwordLabel').toUpperCase()}
              </label>
              <Link href="/forgot-password" style={{ fontSize: 12, color: 'var(--accent)' }}>
                {t('auth.forgotPassword')}
              </Link>
            </div>
            <div style={{ position: 'relative' }}>
              <input id="login-password" autoComplete="current-password" ref={passwordRef} type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required
                placeholder="••••••••"
                style={{ width: '100%', padding: '11px 46px 11px 14px', borderRadius: 8, fontSize: 14, border: '1px solid var(--border-strong)', background: 'var(--bg-elev)', color: 'var(--text)', outline: 'none', boxSizing: 'border-box' }}
                onFocus={e => (e.currentTarget.style.borderColor = 'var(--accent)')}
                onBlur={e => (e.currentTarget.style.borderColor = 'var(--border-strong)')}
              />
              <button type="button" onClick={() => setShowPassword(s => !s)} aria-label={t(showPassword ? 'auth.hidePassword' : 'auth.showPassword')}
                style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', width: 36, height: 36, display: 'grid', placeItems: 'center', color: 'var(--text-2)', background: 'none', border: 'none', borderRadius: 8, cursor: 'pointer' }}>
                {showPassword ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} style={{
            width: '100%', padding: '12px', borderRadius: 'var(--radius-btn)', fontSize: 14, fontWeight: 700,
            background: 'var(--accent)', color: 'var(--accent-fg)', border: 'none', cursor: 'pointer',
            opacity: loading ? 0.6 : 1, marginTop: 4, transition: 'background .15s',
          }}>
            {loading ? t('auth.loginLoading') : t('auth.loginBtn')}
          </button>
        </form>

        <p style={{ textAlign: 'center', fontSize: 14, color: 'var(--text-2)', marginTop: 20, marginBottom: 0 }}>
          {t('auth.noAccount')}{' '}
          <Link href="/signup" style={{ color: 'var(--accent)', fontWeight: 600 }}>
            {t('auth.signUpLink')}
          </Link>
        </p>
      </div>
    </div>
  )
}
