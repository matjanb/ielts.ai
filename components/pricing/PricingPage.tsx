'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { savePendingPlan } from '@/lib/pendingPlan'
import { SiteFooter, SiteHeader, useSignedIn } from '@/components/landing/SiteChrome'
import { Silk } from '@/components/landing/Doodles'
import { PlanCards, PlanTable } from './Plans'

export function PricingPage() {
  const { t } = useLanguage()
  const signedIn = useSignedIn()
  const start = signedIn ? '/dashboard' : '/signup'

  // The tab's name comes from the server in English; the language is known only here
  useEffect(() => { document.title = `${t('nav.pricing')} · ielts.camp` }, [t])

  return (
    <div className="hm">
      <SiteHeader signedIn={signedIn} page="pricing" />

      <section className="hm-hero">
        <Silk />
        <div className="hm-w pp-top">
          <h1>{t('land.price.title')}</h1>
          <p className="sub">{t('plans.lead')}</p>
          <PlanCards freeHref={start} proHref={signedIn ? '/subscription' : '/signup'} />
        </div>
      </section>

      <section className="tint"><div className="hm-w pad mid">
        <h2>{t('plans.side')}</h2>
        <PlanTable />
      </div></section>

      <section><div className="hm-w pad side">
        <h2>{t('land.faq.title')}</h2>
        <div>{[1, 2, 3, 4, 5, 6, 7].map(k => <details key={k}><summary>{t(`plans.q${k}`)}</summary><p>{t(`plans.a${k}`)}</p></details>)}</div>
      </div></section>

      <div className="hm-navy">
        <div className="hm-w end">
          <h2>{t('land.end.title')}</h2>
          <p>{t('plans.endSub')}</p>
          <Link className="hm-btn" href={start} onClick={() => savePendingPlan(null)}>{t('plans.freeBtn')}</Link>
        </div>
        <SiteFooter />
      </div>
    </div>
  )
}
