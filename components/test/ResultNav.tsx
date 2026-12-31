'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Lock, RotateCcw } from 'lucide-react'
import { getListeningTests, getReadingTests } from '@/lib/services/tests'
import { getEntitlement } from '@/lib/services/entitlement'
import { useLanguage } from '@/lib/i18n/LanguageContext'

/** What a student does after a Reading or Listening result: the list, the same test again, the next test. */
export function ResultNav({ skill, testId }: { skill: 'reading' | 'listening'; testId: string }) {
  const { t } = useLanguage()
  const [next, setNext] = useState<{ href: string; title: string; locked: boolean } | null>(null)

  useEffect(() => {
    let alive = true
    const tests = skill === 'reading' ? getReadingTests() : getListeningTests()
    // Plan unknown: no lock is drawn; a closed test sends a free student to the plans itself.
    Promise.all([tests, getEntitlement().then(e => e.subscribed).catch(() => true)])
      .then(([list, subscribed]) => {
        const here = list.findIndex(x => x.id === testId)
        const after = here >= 0 ? list[here + 1] : undefined
        if (!alive || !after) return
        const locked = !subscribed && !after.is_free
        setNext({ href: locked ? `/subscription?from=${skill}` : `/${skill}/${after.id}`, title: after.title, locked })
      })
      .catch(() => { /* no "next test" button; the list link still works */ })
    return () => { alive = false }
  }, [skill, testId])

  return (
    <nav className="result-nav" aria-label={t('results.navLabel')}>
      <Link href={`/${skill}`} className="btn btn-ghost"><ArrowLeft size={14} aria-hidden />{t('results.toList')}</Link>
      <Link href={`/${skill}/${testId}`} className="btn btn-ghost"><RotateCcw size={14} aria-hidden />{t(`${skill}.retakeTest`)}</Link>
      {next && (
        <Link href={next.href} className="btn btn-primary" title={next.locked ? t('freeTier.navLock') : next.title}>
          {t('results.nextTest')}
          {next.locked ? <Lock size={14} aria-label={t('freeTier.navLock')} /> : <ArrowRight size={14} aria-hidden />}
        </Link>
      )}
    </nav>
  )
}
