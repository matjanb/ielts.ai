'use client'

import { useCallback, useEffect, useState } from 'react'
import { getReadingTests } from '@/lib/services/tests'
import { getEntitlement } from '@/lib/services/entitlement'
import { getSessionUserId } from '@/lib/services/auth'
import { getBestAttempts, type BestAttempt } from '@/lib/services/attempts'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { SkillHubHeader, TestCard } from '@/components/dashboard/SkillHub'
import { FocusPractice } from '@/components/practice/FocusPractice'
import type { IeltsTest } from '@/lib/types/database'
import { SkRows } from '@/components/ui/Skeleton'
import { LoadError } from '@/components/ui/LoadError'

export default function ReadingIndexPage() {
  const { t } = useLanguage()
  const [tests, setTests] = useState<IeltsTest[]>([])
  const [state, setState] = useState<'wait' | 'ok' | 'error'>('wait')
  // null until known: no badges flash for subscribers.
  const [subscribed, setSubscribed] = useState<boolean | null>(null)
  // The best handed-in attempt at each test; empty until read, and if the read fails the list simply has no ticks.
  const [best, setBest] = useState<Record<string, BestAttempt>>({})
  // Until both answers are in, "Next test" names no test: it must not jump, or lead to a finished or closed one.
  const [settled, setSettled] = useState({ plan: false, best: false })

  const load = useCallback(() => {
    getReadingTests().then(list => { setTests(list); setState('ok') }).catch(() => setState('error'))
    // Plan unknown: the list stays without "free" and "locked" marks.
    getEntitlement().then(ent => setSubscribed(ent.subscribed)).catch(() => {}).finally(() => setSettled(s => ({ ...s, plan: true })))
    getSessionUserId().then(id => id ? getBestAttempts(id) : {}).then(setBest).catch(() => {}).finally(() => setSettled(s => ({ ...s, best: true })))
  }, [])
  useEffect(load, [load])

  // "Next test" is the first one not done yet that this student may open.
  const firstTest = settled.plan && settled.best
    ? tests.find(test => !best[test.id] && (subscribed === true || test.is_free)) ?? tests.find(test => subscribed === true || test.is_free) ?? tests[0]
    : undefined
  const startHref = firstTest ? `/reading/${firstTest.id}` : null

  return (
    <div className="hub-page">
      <SkillHubHeader
        name={t('dashboard.reading')}
        icon="book"
        nextTest={firstTest?.title ?? t('readingHub.nextFallback')}
        startHref={startHref}
      />

      {/* Weak-spot practice — front and centre, each type starts a drill on tap. */}
      <FocusPractice skill="reading" />

      {/* Full tests */}
      <div className="card hub-card" style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: 'var(--text)' }}>{t('readingHub.passages')}</h3>
          {/* every test here is Academic; a General switch returns with General tests */}
          <span style={{ padding: '5px 10px', borderRadius: 8, fontSize: 12, fontWeight: 600, background: 'var(--bg-soft)', color: 'var(--text)', border: '1px solid var(--border)' }}>Academic</span>
        </div>

        {state === 'wait' ? (
          <SkRows />
        ) : state === 'error' ? (
          <LoadError onRetry={() => { setState('wait'); load() }} />
        ) : tests.length === 0 ? (
          <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--text-3)', fontSize: 14 }}>
            {t('readingHub.empty')}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {tests.map(test => (
              <TestCard
                key={test.id}
                test={test}
                href={`/reading/${test.id}`}
                icon="book"
                questionsLabel={t('hub.questions40')}
                timeLabel={`60 ${t('hub.min')}`}
                access={subscribed === false ? (test.is_free ? 'free' : 'locked') : undefined}
                done={best[test.id] && { band: best[test.id].band, score: best[test.id].score, href: `/reading/${test.id}/results?attempt=${best[test.id].attemptId}` }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
