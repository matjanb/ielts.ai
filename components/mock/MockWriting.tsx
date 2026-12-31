'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { useIsMobile } from '@/lib/hooks/useIsMobile'
import { redirectToPaywallOn403 } from '@/lib/paywall'
import { getWritingPromptsForTest, type WritingPrompt } from '@/lib/services/tests'
import { createClient } from '@/lib/supabase/client'
import { loadSection, saveSection } from '@/lib/mock/section'
import { WRITING_SECONDS, shortAnswerBand, writingSectionBand } from '@/lib/mock/timing'
import { countWords } from '@/lib/ielts/wordCount'
import type { MockEssays } from '@/lib/mock/current'
import { useDeadline } from '@/lib/mock/useDeadline'
import { ExamClock } from './ExamClock'
import { SkQuestions } from '@/components/ui/Skeleton'
import { TestImage } from '@/components/ui/TestImage'

type Task = '1' | '2'
/** `id` of the saved essay; none for a text too short to grade, or when the server could not save it. */
interface Graded { band: number; id?: string }
interface WritingState { startedAt: number; task: Task; texts: Record<Task, string>; submittedAt: number; bands: Partial<Record<Task, number>>; ids: Partial<Record<Task, string>> }

const MIN_WORDS: Record<Task, number> = { '1': 150, '2': 250 }
const MAX_CHARS = 8000 // the limit of the grading route
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/** The grade of an essay this section already sent, if the server has finished it. */
async function findGraded(task: Task, content: string, since: number): Promise<Graded | null> {
  const { data, error } = await createClient()
    .from('writing_submissions')
    .select('id, content, band_score')
    .eq('task_type', task)
    .gte('created_at', new Date(since).toISOString())
    .order('created_at', { ascending: false })
    .limit(5)
  // "Not known" must not turn into a second paid grading: the section offers a retry.
  if (error) throw new TypeError(error.message)
  const row = data.find(r => r.content === content)
  return row?.band_score == null ? null : { band: Number(row.band_score), id: row.id }
}

/**
 * Writing under exam rules: one hour for both tasks, free switching between them,
 * one submission. No paste button, no spelling check. An empty or very short
 * answer gets the band IELTS gives it and never blocks the mock.
 */
export function MockWriting({ testId, mockId, onComplete }: { testId: string; mockId: string; onComplete: (band: number, essays?: MockEssays) => void }) {
  const { t } = useLanguage()
  const isMobile = useIsMobile()
  const [saved] = useState(() => loadSection<WritingState>(mockId, 'writing'))
  const [startedAt, setStartedAt] = useState<number | null>(saved.startedAt ?? null)
  const [task, setTask] = useState<Task>(saved.task ?? '1')
  const [texts, setTexts] = useState<Record<Task, string>>(saved.texts ?? { '1': '', '2': '' })
  const [prompts, setPrompts] = useState<WritingPrompt[] | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [pasteBlocked, setPasteBlocked] = useState(false)
  const [promptOpen, setPromptOpen] = useState(true)
  const copied = useRef('')

  const loadPrompts = useCallback(() => {
    getWritingPromptsForTest(testId)
      .then(list => { setPrompts(list); setLoadFailed(list.length === 0) })
      .catch(() => setLoadFailed(true))
  }, [testId])
  useEffect(() => { loadPrompts() }, [loadPrompts])

  useEffect(() => {
    if (startedAt != null) saveSection<WritingState>(mockId, 'writing', { startedAt, task, texts })
  }, [mockId, startedAt, task, texts])

  async function gradeTask(which: Task, state: Partial<WritingState>, resumed: boolean): Promise<Graded> {
    const done = state.bands?.[which]
    if (done != null) return { band: done, id: state.ids?.[which] }
    const content = texts[which].trim().slice(0, MAX_CHARS)
    const short = shortAnswerBand(countWords(content))
    if (short != null) return { band: short }
    const prompt = prompts?.find(p => p.taskType === which)
    if (!prompt) throw new Error(t('mockExam.writingLoadFailed'))
    // The page was reloaded while the essay was being marked: the server goes on
    // without us, so look for its answer before paying for a second one.
    if (resumed) {
      const giveUpAt = Math.min((state.submittedAt ?? 0) + 120_000, Date.now() + 120_000)
      do {
        const found = await findGraded(which, content, state.startedAt ?? 0)
        if (found) return found
        if (Date.now() < giveUpAt) await wait(5000)
      } while (Date.now() < giveUpAt)
    }
    const res = await fetch('/api/ai/writing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, task_type: which, prompt: prompt.text, mock: true, mockId }),
    })
    if (redirectToPaywallOn403(res)) throw new Error(t('wtest.failed'))
    const data = await res.json().catch(() => ({}))
    if (!res.ok || typeof data.band_score !== 'number') throw new Error(data.error ?? t('wtest.failed'))
    return { band: data.band_score, id: data.submission_id }
  }

  // After a reload both the expired clock and the unfinished submission call this
  // in the same moment, before `submitting` is seen.
  const busy = useRef(false)
  async function submit() {
    if (busy.current || !prompts) return
    busy.current = true
    setConfirming(false); setError(''); setSubmitting(true)
    const state = loadSection<WritingState>(mockId, 'writing')
    const resumed = state.submittedAt != null
    if (!resumed) saveSection<WritingState>(mockId, 'writing', { submittedAt: Date.now() })
    const keep = (which: Task) => (graded: Graded) => {
      const kept = loadSection<WritingState>(mockId, 'writing')
      saveSection<WritingState>(mockId, 'writing', { bands: { ...kept.bands, [which]: graded.band }, ids: { ...kept.ids, [which]: graded.id } })
      return graded
    }
    // What the server needs to count the Writing band itself.
    const ref = (which: Task, { band, id }: Graded) => id ?? (shortAnswerBand(countWords(texts[which].trim().slice(0, MAX_CHARS))) != null ? band : null)
    const [one, two] = await Promise.allSettled([
      gradeTask('1', state, resumed).then(keep('1')),
      gradeTask('2', state, resumed).then(keep('2')),
    ])
    if (one.status === 'fulfilled' && two.status === 'fulfilled') {
      const refs = { '1': ref('1', one.value), '2': ref('2', two.value) }
      onComplete(writingSectionBand(one.value.band, two.value.band), refs['1'] != null && refs['2'] != null ? refs as MockEssays : undefined)
      return
    }
    const failed = one.status === 'rejected' ? one : two as PromiseRejectedResult
    setError(failed.reason instanceof TypeError ? t('wtest.networkError') : failed.reason?.message || t('wtest.failed'))
    setSubmitting(false)
    busy.current = false
  }

  const left = useDeadline(prompts?.length ? startedAt : null, WRITING_SECONDS, submit)
  const timeUp = startedAt != null && left === 0

  // Submitted before a refresh: finish the job, don't reopen the essays.
  const resumedSubmit = useRef(false)
  useEffect(() => {
    if (!prompts?.length || saved.submittedAt == null || resumedSubmit.current) return
    resumedSubmit.current = true
    queueMicrotask(submit)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prompts])

  if (loadFailed) {
    return (
      <div style={{ margin: 'auto', padding: 32, textAlign: 'center' }}>
        <p style={{ color: 'var(--text-2)' }}>{t('mockExam.writingLoadFailed')}</p>
        <button type="button" className="mw-primary" onClick={() => { setLoadFailed(false); loadPrompts() }}>{t('common.retry')}</button>
        <Styles />
      </div>
    )
  }
  if (!prompts) return <SkQuestions />

  if (startedAt == null) {
    return (
      <div className="card" style={{ width: 'calc(100% - 32px)', maxWidth: 480, margin: 'auto', padding: 36, textAlign: 'center' }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 10px', color: 'var(--text)' }}>{t('dashboard.writing')}</h1>
        <p style={{ fontSize: 14.5, lineHeight: 1.6, color: 'var(--text-2)', margin: '0 0 24px' }}>{t('mockExam.writingIntro')}</p>
        <button type="button" className="mw-primary" style={{ width: '100%' }} onClick={() => setStartedAt(Date.now())}>{t('mockExam.start')}</button>
        <Styles />
      </div>
    )
  }

  const words: Record<Task, number> = { '1': countWords(texts['1']), '2': countWords(texts['2']) }
  const short = (['1', '2'] as const).filter(n => words[n] < MIN_WORDS[n])
  const prompt = prompts.find(p => p.taskType === task)
  const locked = submitting || timeUp || saved.submittedAt != null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div style={{ background: 'var(--exam-bar)', color: '#fff', padding: '8px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexShrink: 0 }}>
        <div role="tablist" style={{ display: 'flex', gap: 6 }}>
          {(['1', '2'] as const).map(n => (
            <button key={n} type="button" role="tab" aria-selected={task === n} onClick={() => setTask(n)} className="mw-tab">Task {n}</button>
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <ExamClock seconds={left} announce />
          <button type="button" className="mw-submit" disabled={submitting} onClick={() => short.length > 0 && !timeUp ? setConfirming(true) : submit()}>
            {submitting ? t('wtest.analysing') : isMobile ? t('mockExam.submit') : t('mockExam.submitBoth')}
          </button>
        </div>
      </div>

      {confirming && (
        <div role="alertdialog" aria-label={t('mockExam.submitBoth')} className="mw-notice">
          <span>
            {short.map(n => t('mockExam.taskWords', { task: n, n: String(words[n]), min: String(MIN_WORDS[n]) })).join(' ')} {t('mockExam.submitAnyway')}
          </span>
          <span style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={() => setConfirming(false)}>{t('mockExam.keepWriting')}</button>
            <button type="button" onClick={submit}>{t('mockExam.submit')}</button>
          </span>
        </div>
      )}
      {error && (
        <div role="alert" className="mw-notice">
          <span>{error}</span>
          <button type="button" onClick={submit}>{t('common.retry')}</button>
        </div>
      )}
      {submitting && <div role="status" className="mw-notice"><span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span className="is-wait">{t('mockExam.writingGrading')}</span></span></div>}

      <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', flex: 1, minHeight: 0 }}>
        <section style={{ width: isMobile ? '100%' : '44%', flexShrink: 0, maxHeight: isMobile ? (promptOpen ? '38vh' : 48) : undefined, overflow: 'auto', background: 'var(--bg-elev)', borderRight: isMobile ? 'none' : '1px solid var(--border-strong)', borderBottom: isMobile ? '1px solid var(--border-strong)' : 'none', padding: isMobile ? '0 16px 12px' : '20px 24px' }}>
          {isMobile ? (
            <button type="button" aria-expanded={promptOpen} onClick={() => setPromptOpen(o => !o)} style={{ position: 'sticky', top: 0, width: '100%', minHeight: 46, display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--bg-elev)', border: 'none', color: 'var(--text)', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
              Writing Task {task} <span aria-hidden>{promptOpen ? '▲' : '▼'}</span>
            </button>
          ) : <h2 style={{ margin: '0 0 6px', fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>Writing Task {task}</h2>}
          <p style={{ fontSize: 13, color: 'var(--text-2)', margin: '0 0 14px' }}>
            {t('mockExam.taskAdvice', { min: task === '1' ? '20' : '40', words: String(MIN_WORDS[task]) })}
          </p>
          <p style={{ fontSize: 16, lineHeight: 1.65, color: 'var(--text)', whiteSpace: 'pre-wrap', margin: 0 }}>{prompt?.text}</p>
          {prompt?.imageUrl && (
            <a href={prompt.imageUrl} target="_blank" rel="noopener noreferrer" title={t('wtest.openFigure')} style={{ display: 'block', marginTop: 16 }}>
              <TestImage src={prompt.imageUrl} alt={`Writing Task ${task}`} style={{ borderRadius: 8, border: '1px solid var(--border)' }} />
            </a>
          )}
        </section>

        <section style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', background: 'var(--bg)' }}>
          <textarea
            key={task}
            aria-label={`Writing Task ${task}`}
            value={texts[task]}
            readOnly={locked}
            onChange={e => setTexts(prev => ({ ...prev, [task]: e.target.value }))}
            onCopy={() => { copied.current = window.getSelection()?.toString() ?? '' }}
            onCut={() => { copied.current = window.getSelection()?.toString() ?? '' }}
            onPaste={e => {
              // Moving your own sentences around is fine, text from elsewhere is not.
              if (copied.current && e.clipboardData.getData('text') === copied.current) return
              e.preventDefault()
              setPasteBlocked(true)
            }}
            onDrop={e => e.preventDefault()}
            spellCheck={false} autoCorrect="off" autoCapitalize="off" autoComplete="off"
            data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false" data-lt-active="false"
            style={{ flex: 1, minHeight: 0, width: '100%', resize: 'none', border: 'none', outline: 'none', padding: isMobile ? 16 : '20px 24px', fontSize: 16, lineHeight: 1.7, background: 'transparent', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}
          />
          <div style={{ flexShrink: 0, display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 16px calc(10px + env(safe-area-inset-bottom))', borderTop: '1px solid var(--border)', fontSize: 13, color: 'var(--text-2)' }}>
            <span>{pasteBlocked ? t('mockExam.pasteOff') : ''}</span>
            <strong style={{ color: 'var(--text)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{t('mockExam.words', { n: String(words[task]) })}</strong>
          </div>
        </section>
      </div>
      <Styles />
    </div>
  )
}

function Styles() {
  return (
    <style>{`
      .mw-primary { min-height: 48px; padding: 0 24px; border: none; border-radius: 12px; background: var(--accent); color: var(--accent-fg); font-size: 15px; font-weight: 700; cursor: pointer; }
      .mw-tab { min-height: 34px; padding: 0 14px; border: none; border-radius: 8px; background: rgba(255,255,255,.18); color: #fff; font-size: 13px; font-weight: 700; cursor: pointer; }
      .mw-tab[aria-selected="true"] { background: var(--exam-key); color: #001a55; }
      .mw-submit { min-height: 34px; padding: 0 14px; border: none; border-radius: 8px; background: var(--exam-btn); color: #fff; font-size: 13px; font-weight: 700; cursor: pointer; white-space: nowrap; }
      .mw-submit:disabled { opacity: 0.6; cursor: default; }
      /* A narrow phone: two tabs, the clock and the button share 328 px, and "Topshirish" is a long word */
      @media (max-width: 420px) { .mw-tab, .mw-submit { padding: 0 9px; } }
      .mw-notice { flex-shrink: 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 16px; background: var(--accent-soft); border-bottom: 1px solid var(--accent); color: var(--text); font-size: 13.5px; line-height: 1.5; }
      .mw-notice button { min-height: 36px; padding: 0 14px; border: 1px solid var(--border-strong); border-radius: 8px; background: var(--bg-elev); color: var(--text); font-size: 13px; font-weight: 600; cursor: pointer; }
    `}</style>
  )
}
