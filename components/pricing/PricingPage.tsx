'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher'
import { DotMark, Wordmark } from '@/components/brand/DotMark'
import { createClient } from '@/lib/supabase/client'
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
      <header className="ll-blk"><div className="ll-in" style={{ display: 'flex', alignItems: 'center', gap: 20, minHeight: 84 }}>
        <Link href="/" aria-label="ielts.camp" style={{ display: 'inline-flex', alignItems: 'center', gap: 7, marginRight: 'auto', fontSize: 23, fontWeight: 800, letterSpacing: '-0.04em' }}><DotMark size={34} /><Wordmark /></Link>
        <LanguageSwitcher />
        <Link href={signedIn ? '/dashboard' : '/login'} style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{t(signedIn ? 'nav.dashboard' : 'nav.login')}</Link>
      </div></header>

      <section className="ll-yel" style={{ paddingTop: 88 }}><div className="ll-in" style={{ textAlign: 'center' }}>
        <h1 style={{ fontSize: 'clamp(38px, 5.4vw, 80px)' }}>{t('land.price.title')}</h1>
        <p className="ll-lead" style={{ marginInline: 'auto', marginBottom: 44 }}>{t('plans.lead')}</p>
        <PlanCards freeHref={signedIn ? '/dashboard' : '/signup'} proHref={signedIn ? '/subscription' : '/signup'} />
      </div></section>

      <section className="ll-blk"><div className="ll-in">
        <h2 style={{ textAlign: 'center' }}>{t('plans.compare')}</h2>
        <PlanTable />
      </div></section>

      <section className="ll-wht"><div className="ll-in ll-fq">
        <h2>{t('land.faq.title')}</h2>
        <div>{[1, 2, 3, 4].map(k => <details key={k} open={k === 1}><summary>{t(`plans.q${k}`)}</summary><p>{t(`plans.a${k}`)}</p></details>)}</div>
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
