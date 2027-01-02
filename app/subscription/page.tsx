'use client'

import { LoadError } from '@/components/ui/LoadError'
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
import { PlanCards, PlanTable } from '@/components/pricing/Plans'
import { DotMark, Wordmark } from '@/components/brand/DotMark'
import { Sk } from '@/components/ui/Skeleton'
import { lastPage } from '@/lib/utils/lastPage'

// Parts of the cabinet that can send a free student here; anything else in ?from= is ignored.
const LOCKED_FROM = ['listening', 'reading', 'writing', 'speaking', 'mockTests', 'vocabulary', 'studyPlan', 'roast', 'practice']

const PROMO_ERRORS: Record<string, string> = {
  invalid: 'subscription.promoInvalid', expired: 'subscription.promoExpired',
  usedUp: 'subscription.promoUsedUp', tooMany: 'subscription.promoTooMany',
}

interface AppliedPromo {
  code: string
  discountId: string
  percentOff: number | null
}

function SubscriptionContent() {
  const { t, language } = useLanguage()
  const router = useRouter()
  const [initialPlan, setInitialPlan] = useState('3mo')
  const [cameFrom, setCameFrom] = useState<string | null>(null)
  // "Back" returns to the page the student left, not always to the cabinet's first screen.
  const [backHref, setBackHref] = useState('/dashboard')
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
      if (!res.ok) { setPromo(null); setPromoError(t(PROMO_ERRORS[data.reason] ?? 'subscription.errNetwork')); return }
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
  // A closed part of the cabinet sends its name: /subscription?from=writing
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const plan = params.get('plan')
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is only known in the browser
    if (PLANS.some(p => p.id === plan)) setInitialPlan(plan!)
    const from = params.get('from')
    if (from && LOCKED_FROM.includes(from)) setCameFrom(from)
    setBackHref(lastPage())
  }, [])

  // Funnel: did the user actually reach the paywall?
  useEffect(() => { track('paywall_viewed') }, [])

  // Someone with access sees their plan here instead of the checkout.
  const [failed, setFailed] = useState(false)
  const [tries, setTries] = useState(0)
  useEffect(() => {
    getUser().then(async ({ user }) => {
      setEmail(user?.email ?? '')
      setProfile(user ? await getProfile(user.id) : null)
    }).catch(() => setFailed(true)) // the plan is unknown: do not offer to buy it again
  }, [tries])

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
        <Sk w={220} h={8} r={4} />
        <div style={{ fontSize: 18, fontWeight: 600, color: 'var(--text)' }}>{t('subscription.activating')}</div>
        <div style={{ fontSize: 14, color: 'var(--text-2)' }}>{t('subscription.activatingSub')}</div>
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
        {/* Anyone signed in has a cabinet to go back to, with a plan or without */}
        {profile || email ? (
          <Link href={backHref} style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-2)', fontSize: 14, textDecoration: 'none' }}>
            <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M11 19l-7-7 7-7"/>
            </svg>
            {t(backHref === '/dashboard' ? 'subscription.back' : 'common.back')}
          </Link>
        ) : (
          <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-display)', fontWeight: 600, letterSpacing: '-0.025em', fontSize: 20, color: 'var(--text)', textDecoration: 'none' }}>
            <DotMark size={22} />
            <Wordmark />
          </Link>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <button
            onClick={async () => {
              // A sign-out that did not happen must not look like one
              const out = await signOut().catch(() => ({ error: true }))
              if (out.error) { alert(t('subscription.errNetwork')); return }
              window.location.href = '/login'
            }}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-2)', fontSize: 14 }}
          >
            {t('subscription.signOut')}
          </button>
          <ThemeToggle />
        </div>
      </header>

      <div style={{ maxWidth: 1180, margin: '0 auto', padding: 'clamp(36px, 8vw, 60px) 20px 80px' }}>
        {/* Heading */}
        <div style={{ textAlign: 'center', marginBottom: 56 }}>
          {/* why the student is here: the closed part they just tapped, in words */}
          {cameFrom && !subscribed && (
            <p style={{ display: 'inline-flex', alignItems: 'center', gap: 8, margin: '0 0 18px', padding: '8px 14px', borderRadius: 14, background: 'var(--accent-soft)', color: 'var(--text)', fontSize: 14, fontWeight: 500, lineHeight: 1.4, textAlign: 'left', maxWidth: '100%' }}>
              <svg aria-hidden="true" width={14} height={14} style={{ flexShrink: 0 }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
              {cameFrom === 'practice' ? t('subscription.lockedPractice')
                : cameFrom === 'reading' || cameFrom === 'listening' ? t('subscription.lockedTest')
                : cameFrom === 'mockTests' ? t('subscription.lockedMock')
                : t('subscription.lockedArea', { name: t(`dashboard.${cameFrom}`) })}
            </p>
          )}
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
                style={{ padding: '12px 22px', borderRadius: 'var(--radius-btn)', border: 'none', background: 'var(--accent)', color: 'var(--accent-fg)', fontWeight: 600, fontSize: 15, cursor: portalLoading ? 'wait' : 'pointer', opacity: portalLoading ? 0.6 : 1 }}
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

        {failed && <div className="card"><LoadError onRetry={() => { setFailed(false); setTries(n => n + 1) }} /></div>}

        {profile !== undefined && !subscribed && <>
        <PlanCards key={initialPlan} initial={initialPlan} freeHref="/dashboard" onPro={handleCheckout} />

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
                  style={{ padding: '11px 20px', borderRadius: 'var(--radius-btn)', border: 'none', background: 'var(--accent)', color: 'var(--accent-fg)', fontWeight: 600, fontSize: 14, cursor: checkingPromo || !promoInput.trim() ? 'default' : 'pointer', opacity: checkingPromo || !promoInput.trim() ? 0.6 : 1 }}
                >
                  {checkingPromo ? '…' : t('subscription.promoApply')}
                </button>
              </div>
              {promoError && <div role="alert" style={{ color: 'var(--danger)', fontSize: 13, marginTop: 8, textAlign: 'center' }}>{promoError}</div>}
            </form>
          )}
        </div>

        <h2 style={{ textAlign: 'center', fontSize: 'clamp(26px, 5vw, 38px)', fontWeight: 700, letterSpacing: '-0.03em', margin: '72px 0 0', color: 'var(--text)' }}>
          {t('plans.compare')}
        </h2>
        <div style={{ color: 'var(--text)' }}><PlanTable /></div>
        </>}

        {/* Trust row */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '12px 32px', marginTop: 48, color: 'var(--text-2)', fontSize: 13, flexWrap: 'wrap', textAlign: 'center' }}>
          {['trustPay', 'trustRefund', 'trustCancel', 'trustAccess'].map(item => (
            <span key={item}><span aria-hidden="true" style={{ color: 'var(--accent)', fontWeight: 700 }}>✓</span>{' '}
              {/* the short line names the 7 days every buyer has; the policy behind the link has the longer terms */}
              {item === 'trustRefund'
                ? <Link href="/refund" style={{ color: 'inherit', textDecoration: 'underline', textUnderlineOffset: 3 }}>{t('subscription.' + item)}</Link>
                : t('subscription.' + item)}
            </span>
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
