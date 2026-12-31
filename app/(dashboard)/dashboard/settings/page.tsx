'use client'

import { LoadError } from '@/components/ui/LoadError'
import { useEffect, useState } from 'react'
import { Save, CreditCard, ExternalLink, Lock, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { useIsMobile } from '@/lib/hooks/useIsMobile'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher'
import { getProfile, updateProfile, saveExamDate } from '@/lib/services/user'
import { getUser, getSessionUserId, updatePassword, passwordErrorKey, signOut } from '@/lib/services/auth'
import { openBillingPortal } from '@/lib/paddle/client'
import { isSubscriptionActive } from '@/lib/subscription'
import { TelegramConnect } from '@/components/agent/TelegramConnect'
import { SkPage } from '@/components/ui/Skeleton'

const SUPPORT_EMAIL = 'support@ielts.camp'

const BANDS = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9]

const primaryBtn = {
  display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 18px',
  borderRadius: 'var(--radius-btn)', fontSize: 14, fontWeight: 600, border: 'none', cursor: 'pointer',
} as const

const inputCls =
  'w-full px-3.5 py-2.5 rounded-[10px] text-sm border border-[var(--field-line)] bg-[var(--bg-elev)] text-[var(--text)] outline-none transition-colors focus:border-[var(--accent)]'
const labelCls = 'block text-xs font-medium text-[var(--text-2)] mb-1.5'

function SectionHeader({ title, desc }: { title: string; desc?: string }) {
  return (
    <div style={{ marginBottom: 18 }}>
      <h2 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)', margin: 0 }}>{title}</h2>
      {desc && <p style={{ fontSize: 13, color: 'var(--text-2)', margin: '3px 0 0' }}>{desc}</p>}
    </div>
  )
}

export default function SettingsPage() {
  const { t } = useLanguage()
  const isMobile = useIsMobile()

  // Profile
  const [fullName, setFullName]     = useState('')
  const [targetBand, setTargetBand] = useState<number>(7.5)
  // YYYY-MM-DD, empty when the student has no date yet.
  const [examDate, setExamDate] = useState('')
  // The student's own today: an exam cannot be set in the past.
  const [today] = useState(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })
  const [email, setEmail]           = useState('')
  const [subscription, setSubscription] = useState('free')
  // What the student can open now, by the same rule the server and the menu use.
  // The stored status alone is wrong for access given by an admin and for a plan
  // that ran out.
  const [hasPro, setHasPro] = useState(false)
  // A Paddle customer has cards, invoices and maybe a live subscription to manage,
  // whether or not the access is still open.
  const [hasBilling, setHasBilling] = useState(false)
  const [loading, setLoading]       = useState(true)
  const [saving, setSaving]         = useState(false)
  const [saved, setSaved]           = useState(false)
  const [error, setError]           = useState('')

  // Password
  const [newPassword, setNewPassword]         = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwSaving, setPwSaving] = useState(false)
  const [pwSaved, setPwSaved]   = useState(false)
  const [pwError, setPwError]   = useState('')

  // Billing portal (Paddle)
  const [portalLoading, setPortalLoading] = useState(false)

  // Delete account
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting]       = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const [failed, setFailed] = useState(false)
  const [tries, setTries] = useState(0)
  useEffect(() => {
    async function load() {
      const { user } = await getUser()
      if (!user) return
      setEmail(user.email ?? '')
      const profile = await getProfile(user.id)
      if (profile) {
        setFullName(profile.full_name ?? '')
        setSubscription(profile.subscription_status ?? 'free')
        setHasPro(isSubscriptionActive(profile))
        setHasBilling(!!profile.stripe_customer_id?.startsWith('ctm_'))
        if (typeof profile.target_band_score === 'number') setTargetBand(profile.target_band_score)
        // A date that has passed is shown as empty: the browser would refuse to save the form with it,
        // and the plans already ignore it. The next save then clears it.
        setExamDate(profile.exam_date && profile.exam_date >= today ? profile.exam_date : '')
      }
      setLoading(false)
    }
    // Without the saved values the form would offer to save blanks over them.
    load().catch(() => setFailed(true))
  }, [tries])

  async function manageBilling() {
    setPortalLoading(true)
    await openBillingPortal(email)
    setPortalLoading(false)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSaving(true)
    setSaved(false)
    try {
      const { user } = await getUser()
      if (!user) return
      const { error: updateError } = await updateProfile(user.id, {
        full_name: fullName,
        target_band_score: targetBand,
      })
      // The exam day is saved by its own call: the daily plan and the study plan count from it.
      const dateError = updateError ? null : (await saveExamDate(user.id, examDate || null)).error
      if (updateError || dateError) setError((updateError ?? dateError)!.message)
      else { setSaved(true); setTimeout(() => setSaved(false), 3000) }
    } catch {
      setError(t('wtest.networkError'))
    } finally {
      setSaving(false)
    }
  }

  async function handlePassword(e: React.FormEvent) {
    e.preventDefault()
    setPwError('')
    setPwSaved(false)
    if (newPassword.length < 8) { setPwError(t('auth.errorWeakPassword')); return }
    if (newPassword !== confirmPassword) { setPwError(t('auth.errorPasswordMismatch')); return }
    setPwSaving(true)
    const { error: pwErr } = await updatePassword(newPassword)
    setPwSaving(false)
    if (pwErr) { setPwError(t(passwordErrorKey(pwErr))); return }
    setNewPassword('')
    setConfirmPassword('')
    setPwSaved(true)
    setTimeout(() => setPwSaved(false), 3000)
  }

  async function handleDelete() {
    setDeleteError('')
    setDeleting(true)
    try {
      const res = await fetch('/api/account/delete', { method: 'POST' })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        setDeleteError(d.error ?? t('settings.deleteFailed'))
        setDeleting(false)
        return
      }
      // The account is gone on the server. What this browser kept for it goes too:
      // drafts of essays and saved advice are stored under the account's id.
      const uid = await getSessionUserId().catch(() => null)
      if (uid) try {
        Object.keys(localStorage).filter(k => k.includes(`:${uid}`)).forEach(k => localStorage.removeItem(k))
      } catch { /* storage closed: nothing to clear */ }
      // The way out is the home page whether or not the sign-in service answers.
      await signOut().catch(() => {})
      window.location.href = '/'
    } catch {
      setDeleteError(t('wtest.networkError'))
      setDeleting(false)
    }
  }

  if (failed) {
    return <div className="hub-page"><div className="card"><LoadError onRetry={() => { setFailed(false); setTries(n => n + 1) }} /></div></div>
  }
  if (loading) {
    return <SkPage />
  }

  return (
    <div style={{ padding: isMobile ? '20px 16px 72px' : '32px 24px 80px' }}>
      <div style={{ maxWidth: 720, margin: '0 auto' }} className="space-y-5">

        {/* Page header */}
        <div style={{ marginBottom: 24 }}>
          <h1 style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--text)', margin: 0 }}>
            {t('dashboard.settings')}
          </h1>
          <p style={{ fontSize: 14, color: 'var(--text-2)', margin: '4px 0 0' }}>{t('settings.subtitle')}</p>
        </div>

        {/* Profile */}
        <section className="card" style={{ padding: 24 }}>
          <SectionHeader title={t('settings.profile')} desc={t('settings.profileDesc')} />
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label htmlFor="set-name" className={labelCls}>{t('settings.fullName')}</label>
              <input type="text" id="set-name" value={fullName} onChange={e => setFullName(e.target.value)} className={inputCls} placeholder={t('settings.fullNamePh')} />
            </div>

            <div style={{ maxWidth: 220 }}>
              <label htmlFor="set-band" className={labelCls}>{t('plan.targetBand')}</label>
              <select id="set-band" value={targetBand} onChange={e => setTargetBand(parseFloat(e.target.value))} className={inputCls + ' sel'} style={{ cursor: 'pointer' }}>
                {BANDS.map(b => <option key={b} value={b}>{b.toFixed(1)}</option>)}
              </select>
            </div>

            <div style={{ maxWidth: 320 }}>
              <label htmlFor="set-exam" className={labelCls}>{t('settings.examDate')}</label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input id="set-exam" type="date" value={examDate} min={today} onChange={e => setExamDate(e.target.value)} aria-describedby="set-exam-hint" className={inputCls} style={{ maxWidth: 200 }} />
                {examDate && <button type="button" onClick={() => { setExamDate(''); document.getElementById('set-exam')?.focus() }} style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer', padding: '6px 4px' }}>{t('settings.examDateClear')}</button>}
              </div>
              <p id="set-exam-hint" style={{ fontSize: 12, color: 'var(--text-2)', margin: '6px 0 0' }}>{t('settings.examDateHint')}</p>
            </div>

            <div>
              <label htmlFor="set-email" className={labelCls}>{t('settings.email')}</label>
              <input type="email" id="set-email" value={email} disabled className="w-full px-3.5 py-2.5 rounded-[10px] text-sm border border-[var(--border)] bg-[var(--bg-soft)] text-[var(--text-3)] cursor-not-allowed" />
              <p style={{ fontSize: 12, color: 'var(--text-3)', margin: '6px 0 0' }}>{t('settings.emailLocked')}</p>
            </div>

            {error && <p role="alert" style={{ fontSize: 13, color: 'var(--danger)' }}>{error}</p>}

            <div style={{ paddingTop: 4 }}>
              <button type="submit" disabled={saving} className="btn-primary text-white disabled:opacity-60" style={primaryBtn}>
                {saving ? <span className="is-wait">{t('settings.saving')}</span>
                  : saved ? t('settings.saved')
                  : <><Save size={14} /> {t('common.save')}</>}
              </button>
            </div>
          </form>
        </section>

        {/* Security */}
        <section className="card" style={{ padding: 24 }}>
          <SectionHeader title={t('settings.security')} desc={t('settings.securityDesc')} />
          <form onSubmit={handlePassword} className="space-y-4">
            <div>
              <label htmlFor="set-pw" className={labelCls}>{t('settings.newPassword')}</label>
              <input type="password" id="set-pw" value={newPassword} onChange={e => setNewPassword(e.target.value)} className={inputCls} placeholder={t('settings.minChars')} autoComplete="new-password" />
            </div>
            <div>
              <label htmlFor="set-pw2" className={labelCls}>{t('settings.confirmPassword')}</label>
              <input type="password" id="set-pw2" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className={inputCls} placeholder={t('settings.repeatPassword')} autoComplete="new-password" />
            </div>

            {pwError && <p role="alert" style={{ fontSize: 13, color: 'var(--danger)' }}>{pwError}</p>}

            <div style={{ paddingTop: 4 }}>
              <button type="submit" disabled={pwSaving || !newPassword} className="btn-primary text-white disabled:opacity-60" style={primaryBtn}>
                {pwSaving ? <span className="is-wait">{t('settings.updating')}</span>
                  : pwSaved ? t('settings.passwordUpdated')
                  : <><Lock size={14} /> {t('settings.updatePassword')}</>}
              </button>
            </div>
          </form>
        </section>

        {/* Subscription */}
        <section className="card" style={{ padding: 24 }}>
          <SectionHeader title={t('dashboard.subscription')} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <CreditCard size={15} style={{ color: 'var(--text-3)' }} />
                <span style={{ fontSize: 13, color: 'var(--text-2)' }}>{t('settings.currentPlan')}</span>
              </div>
              <span style={{
                display: 'inline-block', padding: '3px 12px', borderRadius: 999, fontSize: 12, fontWeight: 600,
                background: hasPro ? 'var(--accent-soft)' : 'var(--bg-soft)',
                color: hasPro ? 'var(--accent)' : 'var(--text-2)',
              }}>
                {hasPro ? t('freeTier.planPro') : t('freeTier.planFree')}
              </span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {!hasPro && (
                <Link href="/subscription" style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 16px', borderRadius: 'var(--radius-btn)',
                  fontSize: 14, fontWeight: 600, textDecoration: 'none',
                  border: '1px solid var(--border-strong)', color: 'var(--text)',
                }}>
                  {t('settings.upgrade')}
                  <ExternalLink size={13} />
                </Link>
              )}
              {/* Paddle's customer portal: cancel, card, invoices. Shown to anyone who
                  has paid, also after the access ran out: a subscription may still be live. */}
              {hasBilling && (
                <button type="button" onClick={manageBilling} disabled={portalLoading} style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '9px 16px', borderRadius: 'var(--radius-btn)',
                  fontSize: 14, fontWeight: 600, background: 'none', cursor: portalLoading ? 'wait' : 'pointer',
                  border: '1px solid var(--border-strong)', color: 'var(--text)',
                }}>
                  {portalLoading ? <span className="is-wait">{t('settings.manage')}</span> : t('settings.manage')}
                  <ExternalLink size={13} />
                </button>
              )}
            </div>
          </div>
          {subscription !== 'free' && (
            <div style={{ marginTop: 12, fontSize: 13 }}>
              <Link href="/refund" style={{ color: 'var(--text-2)' }}>{t('footer.navRefund')}</Link>
              {' · '}
              <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Refund request')}&body=${encodeURIComponent(`Account email: ${email}\n`)}`}
                style={{ color: 'var(--text-2)' }}>{SUPPORT_EMAIL}</a>
            </div>
          )}
        </section>

        {/* Telegram coach */}
        <section className="card" style={{ padding: 24 }}>
          <SectionHeader title={t('settings.telegramTitle')} />
          <TelegramConnect t={t} />
        </section>

        {/* Appearance & Language */}
        <section className="card" style={{ padding: 24 }}>
          <SectionHeader title={t('settings.appearance')} />
          <div className="space-y-1">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0' }}>
              <div>
                <div style={{ fontSize: 14, color: 'var(--text)' }}>{t('settings.theme')}</div>
                <div style={{ fontSize: 12.5, color: 'var(--text-3)', marginTop: 2 }}>{t('settings.themeDesc')}</div>
              </div>
              <ThemeToggle />
            </div>
            <div style={{ height: 1, background: 'var(--border)' }} />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0' }}>
              <div>
                <div style={{ fontSize: 14, color: 'var(--text)' }}>{t('settings.language')}</div>
                <div style={{ fontSize: 12.5, color: 'var(--text-3)', marginTop: 2 }}>{t('settings.languageDesc')}</div>
              </div>
              <LanguageSwitcher />
            </div>
          </div>
        </section>

        {/* Danger zone */}
        <section className="card" style={{ padding: 24 }}>
          <SectionHeader title={t('settings.dangerZone')} desc={t('settings.dangerDesc')} />

          {deleteError && <p role="alert" style={{ fontSize: 13, color: 'var(--danger)', marginBottom: 12 }}>{deleteError}</p>}

          {!confirmingDelete ? (
            <button
              onClick={() => setConfirmingDelete(true)}
              style={{ ...primaryBtn, background: 'transparent', color: 'var(--danger)', border: '1px solid var(--danger)' }}
            >
              <Trash2 size={14} /> {t('settings.deleteAccount')}
            </button>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 14, color: 'var(--text)' }}>{t('settings.deleteConfirm')}</span>
              <button onClick={handleDelete} disabled={deleting} style={{ ...primaryBtn, background: 'var(--danger)', color: 'var(--accent-fg)', opacity: deleting ? 0.6 : 1 }}>
                {deleting ? <span className="is-wait">{t('settings.deleting')}</span> : t('settings.deleteForever')}
              </button>
              <button onClick={() => setConfirmingDelete(false)} disabled={deleting} style={{ ...primaryBtn, background: 'var(--bg-soft)', color: 'var(--text)', border: '1px solid var(--border-strong)' }}>
                {t('common.cancel')}
              </button>
            </div>
          )}
        </section>

      </div>
    </div>
  )
}
