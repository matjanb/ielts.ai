'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { AuthCard, AuthError, AuthField, authButton } from '@/components/auth/AuthForm'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { hasRecoverySession, openRecoveryLink, passwordErrorKey, updatePassword } from '@/lib/services/auth'

/**
 * The page behind the link in the "reset your password" email.
 * The link carries a one-time key (token_hash). It is spent only when the form
 * is sent: mail scanners open links by themselves and would use it up.
 */
export default function ResetPasswordClient() {
  const { t } = useLanguage()
  const tokenHash = useSearchParams().get('token_hash')
  const opened = useRef(false)
  const [state, setState] = useState<'checking' | 'form' | 'expired' | 'done'>(tokenHash ? 'form' : 'checking')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Without a key: a link made by Supabase's standard email, or an expired one.
  useEffect(() => {
    if (tokenHash) return
    let alive = true
    hasRecoverySession().then(ok => { if (alive) setState(ok ? 'form' : 'expired') })
    return () => { alive = false }
  }, [tokenHash])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < 8) { setError(t('auth.errorWeakPassword')); return }
    if (password !== confirm) { setError(t('auth.errorPasswordMismatch')); return }
    setSaving(true)
    if (tokenHash && !opened.current) {
      const { error: linkError } = await openRecoveryLink(tokenHash)
      if (linkError) {
        setSaving(false)
        const key = passwordErrorKey(linkError)
        if (key === 'auth.resetExpiredBody') setState('expired')
        else setError(t(key))
        return
      }
      opened.current = true
    }
    const { error: saveError } = await updatePassword(password)
    setSaving(false)
    if (saveError) { setError(t(passwordErrorKey(saveError))); return }
    setState('done')
  }

  if (state === 'checking') return null

  if (state === 'expired') {
    return (
      <AuthCard title={t('auth.resetExpiredTitle')} subtitle={t('auth.resetExpiredBody')}>
        <Link href="/forgot-password" style={authButton}>{t('auth.resetNewLink')}</Link>
      </AuthCard>
    )
  }

  if (state === 'done') {
    return (
      <AuthCard title={t('settings.passwordUpdated')} subtitle={t('auth.resetDoneBody')}>
        {/* A full load, so that the server sees the new session. */}
        <a href="/dashboard" style={authButton}>{t('auth.resetContinue')}</a>
      </AuthCard>
    )
  }

  return (
    <AuthCard title={t('auth.newPasswordTitle')} subtitle={t('auth.errorWeakPassword')}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {error && <AuthError>{error}</AuthError>}
        <AuthField label={t('settings.newPassword')} type="password" value={password} onChange={setPassword} autoComplete="new-password" />
        <AuthField label={t('settings.confirmPassword')} type="password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
        <button type="submit" disabled={saving} style={{ ...authButton, opacity: saving ? 0.6 : 1 }}>
          {t(saving ? 'settings.updating' : 'settings.updatePassword')}
        </button>
      </form>
    </AuthCard>
  )
}
