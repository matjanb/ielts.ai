'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ThemeProvider } from '@/components/providers/ThemeProvider'
import { LanguageProvider, useLanguage } from '@/lib/i18n/LanguageContext'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { openCheckout, openBillingPortal } from '@/lib/paddle/client'
import { getUser, signOut } from '@/lib/services/auth'
import { getProfile } from '@/lib/services/user'
import { isSubscriptionActive } from '@/lib/subscription'
import { track } from '@/lib/analytics/track'
import { PLANS } from '@/lib/pricing'
import type { Profile } from '@/lib/types/database'

interface AppliedPromo {
  code: string
  discountId: string
  percentOff: number | null
}

const FEATURES = [
  'Diagnostic & placement test',
  'Unlimited mock exams',
  'AI Writing examiner (Task 1 + 2)',
  'AI Speaking examiner (live)',
  'Adaptive daily study plan',
  'Full progress analytics',
]


function CheckIcon() {
  return (
    <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12l5 5L20 7"/>
    </svg>
  )
}

function SubscriptionContent() {
  const { t, language } = useLanguage()
  const router = useRouter()
  const [selected, setSelected] = useState('3mo')
  const [activating, setActivating] = useState(false)
  // undefined until the profile is read: no plans and no checkout before that.
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined)
  const [email, setEmail] = useState('')
  const [portalLoading, setPortalLoading] = useState(false)
  const subscribed = isSubscriptionActive(profile)

  // Promo code: the raw input, the validated discount (if any), and UI state.
  const [promoInput, setPromoInput] = useState('')
  const [promo, setPromo] = useState<AppliedPromo | null>(null)
  const [promoError, setPromoError] = useState('')
  const [checkingPromo, setCheckingPromo] = useState(false)

  async function applyPromo(e: React.FormEvent) {
    e.preventDefault()
    const code = promoInput.trim()
    if (!code) return
    setCheckingPromo(true); setPromoError('')
    try {
      const res = await fetch('/api/promo/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      })
      const data = await res.json()
      if (!res.ok) { setPromo(null); setPromoError(data.error ?? 'Invalid promo code'); return }
      setPromo({ code: data.code, discountId: data.discountId, percentOff: data.percentOff ?? null })
    } catch {
      setPromoError('Network error. Please try again.')
    } finally {
      setCheckingPromo(false)
    }
  }

  function clearPromo() {
    setPromo(null); setPromoInput(''); setPromoError('')
  }

  // Funnel: did the user actually reach the paywall?
  useEffect(() => { track('paywall_viewed') }, [])

  // Someone with access sees their plan here instead of the checkout.
  useEffect(() => {
    getUser().then(async ({ user }) => {
      setEmail(user?.email ?? '')
      setProfile(user ? await getProfile(user.id) : null)
    }).catch(() => setProfile(null))
  }, [])

  // Open the Paddle overlay checkout for the chosen plan, applying a promo
  // discount when one has been validated. Paddle would happily sell a second
  // subscription on top of the first, so read the profile again right before:
  // the plan may have been bought in another tab since this page was opened.
  async function handleCheckout(planId: string) {
    try {
      const { user } = await getUser()
      const fresh = user ? await getProfile(user.id) : null
      if (!user || !fresh) { alert(t('subscription.errNetwork')); return }
      if (isSubscriptionActive(fresh)) { setProfile(fresh); window.scrollTo(0, 0); return }
      track('checkout_started', { plan: planId })
      const opened = await openCheckout(planId, user, promo?.discountId)
      if (!opened) alert('Checkout is not available yet.')
    } catch {
      alert(t('subscription.errNetwork'))
    }
  }

  const planName = PLANS.find(p => p.id === profile?.subscription_plan)?.nameKey
  const until = profile?.lifetime_access || !profile?.subscription_expires_at ? null
    : new Date(profile.subscription_expires_at).toLocaleDateString(language === 'en' ? 'en-GB' : 'ru-RU', language === 'en' ? { day: 'numeric', month: 'long', year: 'numeric' } : undefined)

  // After a successful Paddle checkout we land here with ?checkout=success.
  // Poll the profile until the webhook flips the status to active, then go to
  // the dashboard. Falls back to the dashboard after a timeout (middleware re-checks).
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    if (params.get('checkout') !== 'success') return

    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time post-checkout state
    setActivating(true)
    let cancelled = false
    let tries = 0

    const tick = async () => {
      if (cancelled) return
      tries++
      try {
        const { user } = await getUser()
        if (user) {
          const profile = await getProfile(user.id)
          if (isSubscriptionActive(profile)) { router.replace('/dashboard'); return }
        }
      } catch { /* keep polling */ }
      if (tries < 15) setTimeout(tick, 2000)
      else router.replace('/dashboard')
    }
    tick()
    return () => { cancelled = true }
  }, [router])

  if (activating) {
    return (
      <div style={{ minHeight: 'var(--full-h)', background: 'var(--bg)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, textAlign: 'center' }}>
        <div style={{ width: 36, height: 36, border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <div style={{ fontSize: 18, fontWeight: 600, color: 'var(--text)' }}>Activating your subscription…</div>
        <div style={{ fontSize: 14, color: 'var(--text-2)' }}>This only takes a few seconds.</div>
        <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
      </div>
    )
  }

  return (
    <div style={{ minHeight: 'var(--full-h)', background: 'var(--bg)' }}>
      {/* Header */}
      <header style={{
        padding: '20px 32px', borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: 'var(--bg-elev)',
      }}>
        {subscribed ? (
          <Link href="/dashboard" style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-2)', fontSize: 14, textDecoration: 'none' }}>
            <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M11 19l-7-7 7-7"/>
            </svg>
            {t('subscription.back')}
          </Link>
        ) : (
          <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, letterSpacing: '-0.02em', fontSize: 16, color: 'var(--text)', textDecoration: 'none' }}>
            <svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <path d="M4 19L10 5l3 7 2.5-4L20 19" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <circle cx="20" cy="6" r="2" fill="var(--accent)"/>
            </svg>
            <span>ielts<span style={{ color: 'var(--accent)' }}>.</span>camp</span>
          </Link>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <button
            onClick={async () => { await signOut(); window.location.href = '/login' }}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-2)', fontSize: 14 }}
          >
            Sign out
          </button>
          <ThemeToggle />
        </div>
      </header>

      <div style={{ maxWidth: 1180, margin: '0 auto', padding: 'clamp(36px, 8vw, 60px) 20px 80px' }}>
        {/* Heading */}
        <div style={{ textAlign: 'center', marginBottom: 56 }}>
          <h1 style={{ fontSize: 'clamp(30px, 7vw, 52px)', fontWeight: 700, letterSpacing: '-0.03em', margin: '0 0 14px', color: 'var(--text)' }}>
            {t(subscribed ? 'subscription.haveTitle' : 'subscription.title')}
          </h1>
          <p style={{ fontSize: 17, color: 'var(--text-2)', margin: 0 }}>
            {t(subscribed ? 'subscription.haveSub' : 'subscription.subtitle')}
          </p>
        </div>

        {subscribed && (
          <section className="card" style={{ maxWidth: 520, margin: '0 auto', padding: 28 }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--text)' }}>
              Pro{planName && !profile?.lifetime_access ? ` · ${t(`pricing.${planName}`)}` : ''}
            </div>
            <p style={{ fontSize: 16, color: 'var(--text-2)', margin: '6px 0 20px' }}>
              {until ? t('subscription.haveUntil', { date: until }) : t('subscription.haveForever')}
            </p>
            {profile?.stripe_customer_id?.startsWith('ctm_') && (
              <button
                type="button"
                disabled={portalLoading}
                onClick={async () => { setPortalLoading(true); await openBillingPortal(email); setPortalLoading(false) }}
                style={{ padding: '12px 22px', borderRadius: 10, border: 'none', background: 'var(--accent)', color: 'var(--accent-fg)', fontWeight: 600, fontSize: 15, cursor: portalLoading ? 'wait' : 'pointer', opacity: portalLoading ? 0.6 : 1 }}
              >
                {t('subscription.haveManage')}
              </button>
            )}
            {until && (
              <p style={{ fontSize: 14, lineHeight: 1.5, color: 'var(--text-2)', margin: '20px 0 0' }}>
                {t('subscription.haveChange')}{' '}
                <a href={`mailto:support@ielts.camp?subject=${encodeURIComponent('Change plan')}&body=${encodeURIComponent(`Account email: ${email}\n`)}`} style={{ color: 'var(--text)', fontWeight: 600 }}>support@ielts.camp</a>
              </p>
            )}
          </section>
        )}

        {profile !== undefined && !subscribed && <>
        {/* What's free vs what a plan adds — answers "what am I paying for?" */}
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
          gap: 16, maxWidth: 760, margin: '0 auto 48px',
        }}>
          <div className="card" style={{ padding: 24, background: 'var(--bg-elev)' }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 14 }}>
              {t('subscription.freeColTitle')}
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 11 }}>
              {['freeCol1', 'freeCol2', 'freeCol3'].map(k => (
                <li key={k} style={{ display: 'flex', gap: 10, fontSize: 14, alignItems: 'flex-start', color: 'var(--text)' }}>
                  <CheckIcon /><span>{t(`subscription.${k}`)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="card" style={{ padding: 24, borderColor: 'var(--accent)', background: 'var(--accent-soft)' }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 14 }}>
              {t('subscription.proColTitle')}
            </div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 11 }}>
              {['proCol1', 'proCol2', 'proCol3', 'proCol4'].map(k => (
                <li key={k} style={{ display: 'flex', gap: 10, fontSize: 14, alignItems: 'flex-start', color: 'var(--text)' }}>
                  <CheckIcon /><span>{t(`subscription.${k}`)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Plan cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 16, maxWidth: 1000, margin: '0 auto' }}>
          {PLANS.map(plan => {
            const isSelected = selected === plan.id
            const perMonth = (plan.price / plan.months).toFixed(2)
            const original = plan.fullPrice.toFixed(2)
            return (
              <div
                key={plan.id}
                onClick={() => setSelected(plan.id)}
                className="card"
                style={{
                  padding: 28, position: 'relative', cursor: 'pointer',
                  borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                  borderWidth: isSelected ? 2 : 1,
                  background: plan.popular ? 'var(--accent-soft)' : 'var(--bg-elev)',
                  transform: isSelected ? 'translateY(-4px)' : 'none',
                  transition: 'all .2s',
                }}
              >
                {plan.popular && (
                  <div style={{
                    position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)',
                    padding: '4px 14px', background: 'var(--accent)', color: 'var(--accent-fg)',
                    borderRadius: 999, fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap',
                  }}>
                    {t('pricing.popular')}
                  </div>
                )}
                {plan.best && (
                  <div style={{
                    position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)',
                    padding: '4px 14px', background: 'var(--warn)', color: 'white',
                    borderRadius: 999, fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap',
                  }}>
                    {t('pricing.bestValue')}
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                  <h3 style={{ fontSize: 20, fontWeight: 700, margin: 0, color: 'var(--text)' }}>{t(`pricing.${plan.nameKey}`)}</h3>
                  {plan.discountPct > 0 && (
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '3px 9px', borderRadius: 999 }}>
                      −{plan.discountPct}%
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, marginBottom: 4 }}>
                  <span style={{ fontSize: 16, color: 'var(--text-2)', marginBottom: 6 }}>$</span>
                  <span style={{ fontSize: 48, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1, color: 'var(--text)', fontVariantNumeric: 'tabular-nums' }}>{plan.price}</span>
                  {plan.discountPct > 0 && (
                    <span style={{ fontSize: 15, color: 'var(--text-3)', textDecoration: 'line-through', marginBottom: 6 }}>${original}</span>
                  )}
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 20 }}>
                  {t('pricing.perMo', { p: `$${perMonth}` })}
                </div>

                <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 24px', display: 'grid', gap: 10 }}>
                  {FEATURES.map((f, i) => (
                    <li key={i} style={{ display: 'flex', gap: 10, fontSize: 14, alignItems: 'flex-start', color: 'var(--text)' }}>
                      <CheckIcon />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <button
                  onClick={e => { e.stopPropagation(); handleCheckout(plan.id) }}
                  style={{
                    width: '100%', padding: '14px 16px', borderRadius: 12, fontSize: 14, fontWeight: 600,
                    background: plan.popular ? 'var(--accent)' : 'var(--bg-soft)',
                    color: plan.popular ? 'var(--accent-fg)' : 'var(--text)',
                    border: plan.popular ? 'none' : '1px solid var(--border-strong)',
                    cursor: 'pointer', transition: 'background .15s',
                    justifyContent: 'center', display: 'flex', alignItems: 'center',
                  }}
                >
                  {t('subscription.upgradeBtn')}
                </button>
              </div>
            )
          })}
        </div>

        {/* Promo code */}
        <div style={{ maxWidth: 420, margin: '36px auto 0' }}>
          {promo ? (
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
              padding: '12px 16px', borderRadius: 12, border: '1px solid var(--accent)',
              background: 'var(--accent-soft)',
            }}>
              <span style={{ fontSize: 14, color: 'var(--text)', fontWeight: 600 }}>
                {t('subscription.promoApplied', { code: promo.code })}
                {promo.percentOff ? ` · ${t('subscription.promoOff', { pct: String(promo.percentOff) })}` : ''}
              </span>
              <button
                onClick={clearPromo}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-2)', fontSize: 13, fontWeight: 600 }}
              >
                {t('subscription.promoRemove')}
              </button>
            </div>
          ) : (
            <form onSubmit={applyPromo}>
              <label style={{ display: 'block', textAlign: 'center', fontSize: 13, color: 'var(--text-2)', marginBottom: 10 }}>
                {t('subscription.promoLabel')}
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  value={promoInput}
                  onChange={e => { setPromoInput(e.target.value); if (promoError) setPromoError('') }}
                  placeholder={t('subscription.promoPlaceholder')}
                  style={{ flex: 1, padding: '11px 14px', borderRadius: 10, border: '1px solid var(--border-strong)', background: 'var(--bg-elev)', color: 'var(--text)', fontSize: 14, outline: 'none', textTransform: 'uppercase' }}
                />
                <button
                  type="submit"
                  disabled={checkingPromo || !promoInput.trim()}
                  style={{ padding: '11px 20px', borderRadius: 10, border: 'none', background: 'var(--accent)', color: 'var(--accent-fg)', fontWeight: 600, fontSize: 14, cursor: checkingPromo || !promoInput.trim() ? 'default' : 'pointer', opacity: checkingPromo || !promoInput.trim() ? 0.6 : 1 }}
                >
                  {checkingPromo ? '…' : t('subscription.promoApply')}
                </button>
              </div>
              {promoError && <div style={{ color: 'var(--danger)', fontSize: 13, marginTop: 8, textAlign: 'center' }}>{promoError}</div>}
            </form>
          )}
        </div>

        </>}

        {/* Trust row */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 32, marginTop: 48, color: 'var(--text-2)', fontSize: 13, flexWrap: 'wrap' }}>
          {['🔒 Paddle-encrypted', '✓ 7-day refund', '✕ Cancel anytime', '⚡ Instant access'].map(item => (
            <span key={item}>{item}</span>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function SubscriptionPage() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <SubscriptionContent />
      </LanguageProvider>
    </ThemeProvider>
  )
}
