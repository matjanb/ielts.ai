'use client'

import { useCallback, useEffect, useState } from 'react'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { getListeningTests } from '@/lib/services/tests'
import { getEntitlement } from '@/lib/services/entitlement'
import { SkillHubHeader, TestCard } from '@/components/dashboard/SkillHub'
import { FocusPractice } from '@/components/practice/FocusPractice'
import type { IeltsTest } from '@/lib/types/database'
import { SkRows } from '@/components/ui/Skeleton'
import { LoadError } from '@/components/ui/LoadError'

export default function ListeningIndexPage() {
  const { t } = useLanguage()
  const [tests, setTests] = useState<IeltsTest[]>([])
  const [state, setState] = useState<'wait' | 'ok' | 'error'>('wait')
  // null until known: no badges flash for subscribers.
  const [subscribed, setSubscribed] = useState<boolean | null>(null)

  const load = useCallback(() => {
    getListeningTests().then(list => { setTests(list); setState('ok') }).catch(() => setState('error'))
    // Plan unknown: the list stays without "free" and "locked" marks.
    getEntitlement().then(ent => setSubscribed(ent.subscribed)).catch(() => {})
  }, [])
  useEffect(load, [load])

  const firstTest = tests[0]
  const startHref = firstTest ? `/listening/${firstTest.id}` : null

  return (
    <div className="hub-page">
      <SkillHubHeader
        name={t('dashboard.listening')}
        icon="headphones"
        nextTest={firstTest?.title ?? t('listeningHub.nextFallback')}
        startHref={startHref}
      />

      {/* Weak-spot practice — front and centre, each type starts a drill on tap. */}
      <FocusPractice skill="listening" />

      {/* Full tests */}
      <div className="card hub-card" style={{ marginTop: 16 }}>
        <h3 style={{ margin: '0 0 18px', fontSize: 18, fontWeight: 600, color: 'var(--text)' }}>{t('listeningHub.library')}</h3>

        {state === 'wait' ? (
          <SkRows />
        ) : state === 'error' ? (
          <LoadError onRetry={() => { setState('wait'); load() }} />
        ) : tests.length === 0 ? (
          <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--text-3)', fontSize: 14 }}>
            {t('listening.noTests')}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            {tests.map(test => (
              <TestCard
                key={test.id}
                test={test}
                href={`/listening/${test.id}`}
                icon="headphones"
                questionsLabel={t('hub.questions40')}
                timeLabel={`30 ${t('listening.minutes')}`}
                access={subscribed === false ? (test.is_free ? 'free' : 'locked') : undefined}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
