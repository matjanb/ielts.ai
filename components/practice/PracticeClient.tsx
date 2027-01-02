'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { getUser } from '@/lib/services/auth'
import { logStudySession } from '@/lib/services/attempts'
import { isAnswerCorrect } from '@/lib/utils/answerChecking'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { type PracticeGroup } from '@/lib/services/tests'
import { questionTypeName } from '@/lib/i18n/questionTypes'
import { QuestionRenderer } from './QuestionRenderer'
import { MultiSelectQuestion } from './MultiSelectQuestion'
import { PassageText } from '@/components/test/PassageText'
import { groupQuestions } from '@/lib/utils/multiSelect'
import { gradeChoiceGroups } from '@/lib/utils/choiceMarks'
import { redirectToPaywallOn403 } from '@/lib/paywall'
import { LoadError } from '@/components/ui/LoadError'
import { SkQuestions } from '@/components/ui/Skeleton'

// Each focused drill is a fixed, fast 10-question set of one type. The type is
// chosen on the Reading/Listening hub (weak-spot list) and passed as ?type=…;
// there is no separate config screen.
const DRILL_SIZE = 10

export function PracticeClient({ skill }: { skill: 'reading' | 'listening' }) {
  const router = useRouter()
  const { t } = useLanguage()

  const [type, setType] = useState<string | null>(null)
  const [groups, setGroups] = useState<PracticeGroup[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [done, setDone] = useState(false)
  const [timeLost, setTimeLost] = useState(false)

  const allQuestions = useMemo(() => groups.flatMap(g => g.questions), [groups])
  // "Choose TWO letters" gives a mark for each right letter, in any order, as in the full test.
  const score = useMemo(() => {
    const marks = gradeChoiceGroups(allQuestions, answers)
    return allQuestions.filter(q => marks.get(q.id) ?? isAnswerCorrect(answers[q.id] ?? '', q.correct_answer ?? '')).length
  }, [allQuestions, answers])

  // On load: read the type from the URL, fetch the drill, and start. With no
  // type we send the user back to the hub (where types are chosen).
  const [failed, setFailed] = useState(false)
  const started = useRef(false)
  const openedAt = useRef(0)
  useEffect(() => {
    if (started.current) return
    started.current = true
    const wanted = new URLSearchParams(window.location.search).get('type')
    if (!wanted) { router.replace(`/${skill}`); return }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time drill init
    setType(wanted)

    ;(async () => {
      let set: PracticeGroup[] = []
      try {
        const res = await fetch('/api/practice/set', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ skill, questionType: wanted, difficulty: 'any', limit: DRILL_SIZE }),
        })
        if (redirectToPaywallOn403(res)) return
        if (!res.ok) throw new Error(`practice set ${res.status}`)
        set = (await res.json()).groups ?? []
      } catch { setFailed(true) }
      setGroups(set)
      setLoading(false)
      openedAt.current = Date.now()
      window.scrollTo({ top: 0 })
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const minutes = useRef(1)
  function finish() {
    setDone(true)
    // The time really spent; a page left open counts for 3 minutes a question at most.
    minutes.current = Math.min(allQuestions.length * 3, Math.max(1, Math.round((Date.now() - openedAt.current) / 60_000)))
    logTime()
    window.scrollTo({ top: 0 })
  }

  async function logTime() {
    setTimeLost(false)
    try {
      const { user } = await getUser()
      if (!user) throw new Error('signed out')
      await logStudySession(user.id, skill, minutes.current, 'drill')
    } catch { setTimeLost(true) }
  }

  const skillLabel = t(skill === 'reading' ? 'dashboard.reading' : 'dashboard.listening')

  if (loading) {
    return <SkQuestions note={t('practice.building')} />
  }

  if (failed) {
    return <div className="hub-page"><div className="card"><LoadError onRetry={() => window.location.reload()} /></div></div>
  }

  if (groups.length === 0) {
    return (
      <div style={{ padding: 32 }}>
        <p style={{ color: 'var(--text-3)', fontSize: 14 }}>{t('practice.noMatch')}</p>
        <Link href={`/${skill}`} style={{ display: 'inline-block', marginTop: 12, padding: '8px 16px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg-soft)', color: 'var(--text)', textDecoration: 'none', fontSize: 13 }}>{t('practice.back')}</Link>
      </div>
    )
  }

  const button = { padding: '9px 18px', borderRadius: 'var(--radius-btn)', fontSize: 13, fontWeight: 700, background: 'var(--accent)', color: 'var(--accent-fg)', border: 'none', cursor: 'pointer' }
  const empty = !Object.values(answers).some(Boolean)
  const action = done
    ? <button type="button" onClick={() => window.location.reload()} style={button}>{t('practice.newDrill')}</button>
    : <button type="button" onClick={finish} disabled={empty} style={{ ...button, ...(empty ? { opacity: 0.5, cursor: 'default' } : {}) }}>{t('practice.checkAnswers')}</button>

  return (
    <div style={{ padding: '24px clamp(16px, 4vw, 32px) 80px', width: '100%', maxWidth: 860, minWidth: 0, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, gap: 16, flexWrap: 'wrap' }}>
        <div>
          <Link href={`/${skill}`} style={{ fontSize: 13, color: 'var(--text-3)', textDecoration: 'none' }}>← {skillLabel}</Link>
          <h1 style={{ margin: '4px 0 0', fontSize: 20, fontWeight: 700, color: 'var(--text)' }}>
            {type && questionTypeName(t, type)} · {done ? `${t('practice.score')}: ${score} / ${allQuestions.length}` : `${allQuestions.length} ${t('practice.questionsWord')}`}
          </h1>
        </div>
        {action}
      </div>

      {timeLost && (
        <div role="alert" className="card" style={{ padding: 16, marginBottom: 20, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--text)' }}>{t('practice.timeNotSaved')}</span>
          <button type="button" className="btn btn-primary" onClick={() => { document.querySelector('main')?.focus(); logTime() }}>{t('common.reload')}</button>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {groups.map(g => (
          <div key={g.sectionId} lang="en" className="card" style={{ padding: 20 }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{g.title}</h3>

            {skill === 'listening' && g.audioUrl && (
              <audio controls src={g.audioUrl} style={{ width: '100%', marginBottom: 14 }} />
            )}
            {skill === 'reading' && g.passage && (
              <div style={{ marginBottom: 14, padding: 14, background: 'var(--bg-soft)', borderRadius: 8, maxHeight: 260, overflow: 'auto' }}>
                <PassageText text={g.passage} />
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {groupQuestions(g.questions).map(item => item.kind === 'multi' ? (
                <MultiSelectQuestion
                  key={item.questions[0].id}
                  questions={item.questions}
                  answers={answers}
                  onChange={(id, v) => setAnswers(a => ({ ...a, [id]: v }))}
                  revealed={done}
                />
              ) : (
                <QuestionRenderer
                  key={item.question.id}
                  question={item.question}
                  value={answers[item.question.id] ?? ''}
                  onChange={v => setAnswers(a => ({ ...a, [item.question.id]: v }))}
                  revealed={done}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end' }}>{action}</div>
    </div>
  )
}
