'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher'
import { DotMark, Wordmark } from '@/components/brand/DotMark'
import { createClient } from '@/lib/supabase/client'
import { savePendingPlan } from '@/lib/pendingPlan'
import { PlanCards, PlanTable } from './Plans'
import '@/components/landing/live-landing.css'

export function PricingPage() {
  const { t } = useLanguage()
  const [signedIn, setSignedIn] = useState(false)
  useEffect(() => {
    createClient().auth.getSession().then(({ data }) => setSignedIn(!!data.session)).catch(() => {})
  }, [])

  return (
    <div className="ll">
      <header className="ll-blk"><div className="ll-in ll-top">
        <Link href="/" aria-label="ielts.camp" style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 23, fontWeight: 800, letterSpacing: '-0.04em' }}><DotMark size={34} /><Wordmark /></Link>
        <nav className="ll-cap-nav" aria-label={t('land.nav.label')}>
          <Link href="/essay-checker">{t('nav.essayChecker')}</Link>
          <Link href="/#ll-hz">{t('land.nav.tasks')}</Link>
          <Link href="/pricing" className="on" aria-current="page">{t('nav.pricing')}</Link>
          <Link href="/#ll-schools">{t('footer.navSchools')}</Link>
        </nav>
        <div className="ll-lang"><LanguageSwitcher /></div>
        {signedIn
          ? <Link className="ll-tl" href="/dashboard">{t('nav.dashboard')}</Link>
          : <><Link className="ll-tl" href="/login">{t('nav.login')}</Link><Link className="ll-btn ll-topbtn" href="/signup">{t('plans.freeBtn')}</Link></>}
      </div></header>

      <section className="ll-yel" style={{ paddingTop: 88 }}><div className="ll-in" style={{ textAlign: 'center' }}>
        <h1 style={{ fontSize: 'clamp(38px, 5.4vw, 80px)' }}>{t('land.price.title')}</h1>
        <p className="ll-lead" style={{ marginInline: 'auto', marginBottom: 44 }}>{t('plans.lead')}</p>
        <PlanCards freeHref={signedIn ? '/dashboard' : '/signup'} proHref={signedIn ? '/subscription' : '/signup'} />
      </div></section>

      <section className="ll-blk"><div className="ll-in">
        <h2 style={{ textAlign: 'center' }}>{t('plans.side')}</h2>
        <PlanTable />
      </div></section>

      <section className="ll-wht"><div className="ll-in">
        <h2 style={{ textAlign: 'center' }}>{t('land.faq.title')}</h2>
        <div className="pp-faq">{[1, 2, 3, 4, 5, 6, 7].map(k => <details key={k}><summary>{t(`plans.q${k}`)}</summary><p>{t(`plans.a${k}`)}</p></details>)}</div>
      </div></section>

      <section className="ll-yel"><div className="ll-in pp-end">
        <h2>{t('land.end.title')}</h2>
        <p className="ll-lead">{t('plans.endSub')}</p>
        <Link className="ll-btn ll-d" href={signedIn ? '/dashboard' : '/signup'} onClick={() => savePendingPlan(null)}>{t('plans.freeBtn')}</Link>
      </div></section>

      <footer className="ll-blk"><div className="ll-in ll-ft">
        <Link href="/">ielts.camp</Link>
        <Link href="/privacy">{t('footer.navPrivacy')}</Link>
        <Link href="/terms">{t('footer.navTerms')}</Link>
        <Link href="/refund">{t('footer.navRefund')}</Link>
        <p>{t('land.foot')}</p>
      </div></footer>
    </div>
  )
}
