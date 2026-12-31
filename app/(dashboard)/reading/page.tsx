'use client'

import { useCallback, useEffect, useState } from 'react'
import { getReadingTests } from '@/lib/services/tests'
import { getEntitlement } from '@/lib/services/entitlement'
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

  const load = useCallback(() => {
    getReadingTests().then(list => { setTests(list); setState('ok') }).catch(() => setState('error'))
    // Plan unknown: the list stays without "free" and "locked" marks.
    getEntitlement().then(ent => setSubscribed(ent.subscribed)).catch(() => {})
  }, [])
  useEffect(load, [load])

  const firstTest = tests[0]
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
          <div style={{ display: 'flex', gap: 4 }}>
            {['Academic', 'General'].map(f => (
              <button key={f} style={{
                padding: '5px 10px', borderRadius: 8, fontSize: 12, fontWeight: 600,
                background: f === 'Academic' ? 'var(--bg-soft)' : 'transparent',
                color: f === 'Academic' ? 'var(--text)' : 'var(--text-2)',
                border: f === 'Academic' ? '1px solid var(--border)' : '1px solid transparent',
                cursor: 'pointer',
              }}>
                {f}
              </button>
            ))}
          </div>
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
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
