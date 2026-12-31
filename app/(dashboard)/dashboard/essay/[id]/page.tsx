'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { createClient } from '@/lib/supabase/client'
import { getSessionUserId } from '@/lib/services/auth'
import { WritingFeedback } from '@/components/writing/WritingFeedback'
import { toResult, type Submission } from '@/components/writing/WritingHistory'
import { SkRows } from '@/components/ui/Skeleton'
import { LoadError } from '@/components/ui/LoadError'
import { UUID_RE } from '@/lib/utils/uuid'

const FIELDS = 'id, task_type, prompt, content, band_score, task_achievement, coherence_cohesion, lexical_resource, grammatical_accuracy, ai_feedback, created_at'

/**
 * One checked essay with its whole breakdown. Open to a free account too: the Writing
 * section is not, and an essay checked on /essay-checker has to be readable somewhere.
 * "latest" in the address opens the newest one.
 */
export default function EssayPage() {
  const { t } = useLanguage()
  const { id } = useParams<{ id: string }>()
  const [state, setState] = useState<'wait' | 'ok' | 'none' | 'error'>('wait')
  const [essay, setEssay] = useState<Submission | null>(null)

  const load = useCallback(async (alive: () => boolean = () => true) => {
    // An address that is not an essay id has nothing to load, and nothing to retry.
    if (id !== 'latest' && !UUID_RE.test(id)) { setState('none'); return }
    try {
      const userId = await getSessionUserId()
      if (!alive()) return
      if (!userId) { setState('none'); return }
      // The database gives a student only their own rows; the user filter keeps "latest" to them as well.
      const rows = createClient().from('writing_submissions').select(FIELDS).eq('user_id', userId)
      const { data, error } = id === 'latest'
        ? await rows.order('created_at', { ascending: false }).limit(1).maybeSingle()
        : await rows.eq('id', id).maybeSingle()
      if (!alive()) return
      if (error) { setState('error'); return }
      setEssay(data as Submission | null)
      setState(data ? 'ok' : 'none')
    } catch {
      if (alive()) setState('error')
    }
  }, [id])

  useEffect(() => {
    let on = true
    load(() => on)
    return () => { on = false }
  }, [load])

  const result = essay ? toResult(essay) : null

  return (
    <div className="hub-page" style={{ maxWidth: 820 }}>
      <h1 style={{ fontSize: 26, fontWeight: 700, margin: '0 0 16px', color: 'var(--text)' }}>{t('wtest.essayTitle')}</h1>

      {state === 'wait' && <div className="card hub-card"><SkRows n={5} h={56} /></div>}
      {state === 'error' && <div className="card hub-card"><LoadError onRetry={() => { setState('wait'); load() }} /></div>}
      {(state === 'none' || (state === 'ok' && !result)) && (
        <div className="card hub-card">
          <p style={{ margin: '0 0 12px', color: 'var(--text-2)' }}>{t('wtest.essayNotFound')}</p>
          <Link href="/dashboard" style={{ color: 'var(--accent)', fontWeight: 600 }}>{t('wtest.essayToOverview')}</Link>
        </div>
      )}

      {state === 'ok' && essay && result && (
        <>
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <WritingFeedback result={result} taskType={essay.task_type === '1' ? '1' : '2'} style={{ background: 'transparent' }} />
          </div>
          <div className="card" style={{ marginTop: 16, padding: 24 }}>
            <h2 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 10px', color: 'var(--text)' }}>{t('wtest.essayText')}</h2>
            {/* The essay is always in English, whatever the language of the site. */}
            <p lang="en" style={{ margin: 0, fontSize: 14, lineHeight: 1.65, color: 'var(--text-2)', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{essay.content}</p>
          </div>
          <p style={{ margin: '16px 0 0' }}>
            <Link href="/dashboard" style={{ color: 'var(--accent)', fontWeight: 600 }}>{t('wtest.essayToOverview')}</Link>
          </p>
        </>
      )}
    </div>
  )
}
