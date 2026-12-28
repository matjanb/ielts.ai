'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ThemeProvider } from '@/components/providers/ThemeProvider'
import { LanguageProvider, useLanguage } from '@/lib/i18n/LanguageContext'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { openCheckout } from '@/lib/paddle/client'
import { getUser, signOut } from '@/lib/services/auth'
import { getProfile } from '@/lib/services/user'
import { isSubscriptionActive } from '@/lib/subscription'
import { track } from '@/lib/analytics/track'
import { PLANS } from '@/lib/pricing'
import { PlanCards, PlanTable } from '@/components/pricing/Plans'
import { DotMark, Wordmark } from '@/components/brand/DotMark'

// Open the Paddle overlay checkout for the chosen plan, applying a promo
// discount when one has been validated.
async function handleCheckout(planId: string, discountId?: string | null) {
  try {
    track('checkout_started', { plan: planId })
    const { user } = await getUser()
    const opened = await openCheckout(planId, user, discountId)
    if (!opened) alert('Checkout is not available yet.')
  } catch {
    alert('Network error. Please try again.')
  }
}

interface AppliedPromo {
  code: string
  discountId: string
  percentOff: number | null
}

function SubscriptionContent() {
  const { t } = useLanguage()
  const router = useRouter()
  const [initialPlan, setInitialPlan] = useState('3mo')
  const [activating, setActivating] = useState(false)
  const [subscribed, setSubscribed] = useState(false)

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
      if (!res.ok) { setPromo(null); setPromoError(data.error ?? t('subscription.promoInvalid')); return }
      setPromo({ code: data.code, discountId: data.discountId, percentOff: data.percentOff ?? null })
    } catch {
      setPromoError(t('subscription.errNetwork'))
    } finally {
      setCheckingPromo(false)
    }
  }

  function clearPromo() {
    setPromo(null); setPromoInput(''); setPromoError('')
  }

  // The pricing page sends the chosen period along: /subscription?plan=12mo
  useEffect(() => {
    const plan = new URLSearchParams(window.location.search).get('plan')
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is only known in the browser
    if (PLANS.some(p => p.id === plan)) setInitialPlan(plan!)
  }, [])

  // Funnel: did the user actually reach the paywall?
  useEffect(() => { track('paywall_viewed') }, [])

  // Know whether the visitor already has an active plan — only then does
  // "Back to dashboard" make sense (non-subscribers would just bounce back here).
  useEffect(() => {
    getUser().then(async ({ user }) => {
      if (!user) return
      const profile = await getProfile(user.id)
      setSubscribed(isSubscriptionActive(profile))
    })
  }, [])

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
        <div style={{ fontSize: 18, fontWeight: 600, color: 'var(--text)' }}>{t('subscription.activating')}</div>
        <div style={{ fontSize: 14, color: 'var(--text-2)' }}>{t('subscription.activatingSub')}</div>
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
            <DotMark size={22} />
            <Wordmark />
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
            {t('subscription.title')}
          </h1>
          <p style={{ fontSize: 17, color: 'var(--text-2)', margin: 0 }}>
            {t('subscription.subtitle')}
          </p>
        </div>

        <PlanCards key={initialPlan} initial={initialPlan} freeHref="/dashboard" onPro={planId => handleCheckout(planId, promo?.discountId)} />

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

        <h2 style={{ textAlign: 'center', fontSize: 'clamp(26px, 5vw, 38px)', fontWeight: 700, letterSpacing: '-0.03em', margin: '72px 0 0', color: 'var(--text)' }}>
          {t('plans.compare')}
        </h2>
        <div style={{ color: 'var(--text)' }}><PlanTable /></div>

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
