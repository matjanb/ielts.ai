'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AuthCard, AuthError, AuthField, authButton, authLink } from '@/components/auth/AuthForm'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { passwordErrorKey, resetPassword } from '@/lib/services/auth'

export default function ForgotPasswordPage() {
  const { t } = useLanguage()
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSending(true)
    const { error: sendError } = await resetPassword(email.trim())
    setSending(false)
    if (sendError) { setError(t(passwordErrorKey(sendError))); return }
    setSent(true)
  }

  // The same answer whether or not the address has an account, so that nobody
  // can find out here who is registered.
  if (sent) {
    return (
      <AuthCard title={t('auth.resetSentTitle')} subtitle={t('auth.resetSentBody', { email: email.trim() })}>
        <button type="button" onClick={() => setSent(false)} style={{ ...authButton, background: 'none', color: 'var(--text)', border: '1px solid var(--border-strong)' }}>
          {t('auth.resetSendAgain')}
        </button>
        <p style={{ textAlign: 'center', fontSize: 14, margin: '20px 0 0' }}><Link href="/login" style={authLink}>{t('auth.backToLogin')}</Link></p>
      </AuthCard>
    )
  }

  return (
    <AuthCard title={t('auth.resetTitle')} subtitle={t('auth.resetSubtitle')}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {error && <AuthError>{error}</AuthError>}
        <AuthField label={t('auth.emailLabel')} type="email" value={email} onChange={setEmail} autoComplete="email" placeholder="you@example.com" />
        <button type="submit" disabled={sending} style={{ ...authButton, opacity: sending ? 0.6 : 1 }}>
          {t(sending ? 'auth.resendEmailLoading' : 'auth.resetSend')}
        </button>
      </form>
      <p style={{ textAlign: 'center', fontSize: 14, margin: '20px 0 0' }}><Link href="/login" style={authLink}>{t('auth.backToLogin')}</Link></p>
    </AuthCard>
  )
}
