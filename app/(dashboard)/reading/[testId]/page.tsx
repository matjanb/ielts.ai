'use client'

import { Fragment, useState, useEffect, useCallback, useRef } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { Send, Clock, BookOpen } from 'lucide-react'
import { useLanguage, htmlLang } from '@/lib/i18n/LanguageContext'
import type { IeltsTest, TestSection, Question } from '@/lib/types/database'
import { LoadError } from '@/components/ui/LoadError'
import { getTestById, getSectionsByTestId, getTestQuestions } from '@/lib/services/tests'
import { createAttempt, saveAnswer as saveAnswerService } from '@/lib/services/attempts'
import { getSessionUserId, getUser } from '@/lib/services/auth'
import { groupQuestions as groupMultiSelect } from '@/lib/utils/multiSelect'
import { splitInstruction, trueFalseChoices, letterRange } from '@/lib/utils/readingInstruction'
import { MultiSelectQuestion } from '@/components/practice/MultiSelectQuestion'
import { useIsMobile } from '@/lib/hooks/useIsMobile'
import { useAbandonTracker } from '@/lib/agent/useAbandonTracker'
import { REACTION_STORAGE_KEY } from '@/components/agent/ReactionBanner'
import { PassageText } from '@/components/test/PassageText'
import { AnnotatedPassage } from '@/components/mock/AnnotatedPassage'
import { ExamClock } from '@/components/mock/ExamClock'
import { TimeLeftNote } from '@/components/test/TimeLeftNote'
import { paneKeys } from '@/lib/utils/paneKeys'
import { ExamQuestionNav, useQuestionJump, type NavQuestion } from '@/components/mock/ExamQuestionNav'
import { SubmitReview } from '@/components/test/SubmitReview'
import { clearSections, loadSection, saveSection } from '@/lib/mock/section'
import { foundProgress, progressId, sameAttempt, type FoundProgress, type TestProgress } from '@/lib/utils/testProgress'
import { ResumeChoice } from '@/components/test/ResumeChoice'
import { READING_SECONDS } from '@/lib/mock/timing'
import { useDeadline } from '@/lib/mock/useDeadline'
import type { Mark } from '@/lib/utils/passage'
import { SkTestStart } from '@/components/ui/Skeleton'
import { TestImage } from '@/components/ui/TestImage'

type QuestionWithSection = Question & { sectionNumber: number; sectionTitle: string; passageText: string }

/** What the mock keeps in the browser, so a refresh loses nothing. */
interface ReadingState { startedAt: number; attemptId: string | null; answers: Record<string, string>; flags: number[]; marks: Record<number, Mark[]> }

// ── Timer ─────────────────────────────────────────────────────────────────────

// Counted from the moment the test began, not by subtracting a second per tick:
// a browser slows the ticks of a tab in the background, and the clock fell behind.
function Timer({ startedAt, totalSeconds, onExpire }: { startedAt: number | null; totalSeconds: number; onExpire: () => void }) {
  const seconds = useDeadline(startedAt, totalSeconds, onExpire)

  const { t } = useLanguage()
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  const urgent = seconds < 300

  return (
    <div role="timer" aria-label={t('qnav.timeLeft')} style={{
      display: 'flex', alignItems: 'center', gap: 8,
      padding: '5px 12px', borderRadius: 8, fontSize: 13, fontWeight: 600, fontVariantNumeric: 'tabular-nums',
      background: urgent ? 'color-mix(in srgb, var(--danger) 12%, transparent)' : 'var(--bg-soft)',
      color: urgent ? 'var(--danger)' : 'var(--text-2)',
    }}>
      <Clock size={13} strokeWidth={2} />
      {m}:{String(s).padStart(2, '0')}
      <TimeLeftNote seconds={seconds} />
    </div>
  )
}

// ── Question Renderer ─────────────────────────────────────────────────────────

function ReadingQuestion({
  question,
  answer,
  onChange,
}: {
  question: QuestionWithSection
  answer: string
  onChange: (v: string) => void
}) {
  const { t, language } = useLanguage()
  // The empty first line of a list is in the student's language, the rest of the test in English.
  const own = htmlLang(language)
  const qText = splitInstruction(question.question_text).text
  // The test is in English, so its fields are named in English as well.
  const name = `Question ${question.question_number}`

  const selectStyle: React.CSSProperties = {
    padding: '6px 10px', borderRadius: 8, fontSize: 14,
    border: '1px solid var(--field-line)', background: 'var(--bg-elev)',
    color: 'var(--text)', outline: 'none', cursor: 'pointer',
  }

  if (question.question_type === 'true_false') {
    return (
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <select lang="en" aria-label={name} value={answer} onChange={e => onChange(e.target.value)}
          style={{ ...selectStyle, flexShrink: 0 }}
          onFocus={e => (e.currentTarget.style.borderColor = 'var(--accent)')}
          onBlur={e => (e.currentTarget.style.borderColor = 'var(--field-line)')}
        >
          <option value="" lang={own}>{t('reading.select')}</option>
          {trueFalseChoices(question.question_text).map(c => <option key={c}>{c}</option>)}
        </select>
        <p lang="en" style={{ fontSize: 15, color: 'var(--text)', lineHeight: 1.6, margin: 0 }}>{qText}</p>
      </div>
    )
  }

  if (question.question_type === 'multiple_choice') {
    const text = qText
    const questionPart = text.split(/[A-D]\)/)[0].trim()
    const optionMatches = text.match(/[A-D]\) [\s\S]+?(?=[A-D]\)|$)/g) ?? []
    const letters = ['A', 'B', 'C', 'D']
    return (
      <div lang="en" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <p style={{ fontSize: 15, color: 'var(--text)', fontWeight: 500, margin: 0, lineHeight: 1.6 }}>{questionPart}</p>
        <div role="group" aria-label={name} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {optionMatches.map((opt, i) => {
            const sel = answer === letters[i]
            return (
              <button key={i} type="button" aria-pressed={sel} onClick={() => onChange(letters[i])} style={{
                width: '100%', textAlign: 'left', display: 'flex', alignItems: 'flex-start', gap: 10,
                padding: '10px 14px', borderRadius: 10, fontSize: 15,
                border: `1px solid ${sel ? 'var(--accent)' : 'var(--border)'}`,
                background: sel ? 'var(--accent-soft)' : 'var(--bg-elev)',
                color: sel ? 'var(--accent)' : 'var(--text)',
                cursor: 'pointer', transition: 'all .15s',
              }}>
                <span style={{ flexShrink: 0, width: 20, height: 20, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, marginTop: 1, background: sel ? 'var(--accent)' : 'var(--bg-soft)', color: sel ? 'var(--accent-fg)' : 'var(--text-2)' }}>
                  {letters[i]}
                </span>
                <span>{opt.replace(/^[A-D]\)\s*/, '')}</span>
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  if (question.question_type === 'matching' || question.question_type === 'matching_headings') {
    const { options } = splitInstruction(question.question_text)
    const choices = options.length > 0
      ? options
      : question.question_type === 'matching_headings'
        ? ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x'].map(key => ({ key, label: '' }))
        : letterRange(question.question_text).map(key => ({ key, label: '' }))
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <p lang="en" style={{ fontSize: 15, color: 'var(--text)', lineHeight: 1.6, margin: 0 }}>{qText}</p>
        <select lang="en" aria-label={name} value={answer} onChange={e => onChange(e.target.value)} style={{ ...selectStyle, maxWidth: '100%' }}
          onFocus={e => (e.currentTarget.style.borderColor = 'var(--accent)')}
          onBlur={e => (e.currentTarget.style.borderColor = 'var(--field-line)')}
        >
          <option value="" lang={own}>{t('reading.selectDash')}</option>
          {choices.map(({ key, label }) => <option key={key} value={key}>{label ? `${key} — ${label}` : key}</option>)}
        </select>
      </div>
    )
  }

  // fill_blank
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {question.image_url && (
        <TestImage src={question.image_url} alt="Question diagram" style={{ borderRadius: 10, border: '1px solid var(--border)' }} />
      )}
      <p lang="en" style={{ fontSize: 14, color: 'var(--text)', lineHeight: 1.55, margin: 0 }}>{qText}</p>
      <input type="text" lang="en" aria-label={name} value={answer} onChange={e => onChange(e.target.value)}
        placeholder={t('reading.typeAnswer')}
        style={{ padding: '9px 12px', borderRadius: 8, fontSize: 15, border: '1px solid var(--field-line)', background: 'var(--bg-elev)', color: 'var(--text)', outline: 'none' }}
        onFocus={e => (e.currentTarget.style.borderColor = 'var(--accent)')}
        onBlur={e => (e.currentTarget.style.borderColor = 'var(--field-line)')}
      />
    </div>
  )
}

// ── Block instruction ─────────────────────────────────────────────────────────
// Word limits, "NB you may use any letter more than once" and the box of headings,
// people or endings, exactly as a printed paper shows them above the questions.

function BlockInstruction({ question }: { question: Question }) {
  const { instruction, heading, options } = splitInstruction(question.question_text)
  if (!instruction && options.length === 0) return null
  return (
    <div lang="en" style={{ marginBottom: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
      {instruction && <p style={{ fontSize: 14, fontStyle: 'italic', color: 'var(--text-2)', lineHeight: 1.55, margin: 0 }}>{instruction}</p>}
      {heading && <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)', margin: 0 }}>{heading}</p>}
      {options.length > 0 && (
        <div style={{ padding: '12px 14px', borderRadius: 10, border: '1px solid var(--border-strong)', background: 'var(--bg-soft)', display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 12, rowGap: 6, fontSize: 14, lineHeight: 1.5 }}>
          {options.map(o => (
            <Fragment key={o.key}>
              <span style={{ fontWeight: 700, color: 'var(--text)' }}>{o.key}</span>
              <span style={{ color: 'var(--text)' }}>{o.label}</span>
            </Fragment>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Start Screen ──────────────────────────────────────────────────────────────

function StartScreen({ test, starting, found, onStart, onContinue, onExpire }: {
  test: IeltsTest; starting: boolean; found: FoundProgress; onStart: () => void; onContinue: () => void; onExpire: () => void
}) {
  const { t } = useLanguage()
  return (
    <div style={{ maxWidth: 480, margin: 'auto', padding: 16 }}>
      <div className="card" style={{ padding: 40, textAlign: 'center', boxShadow: 'var(--shadow-lg)' }}>
        <div style={{ width: 56, height: 56, borderRadius: 16, background: 'var(--accent-soft)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
          <BookOpen size={24} strokeWidth={1.8} style={{ color: 'var(--accent)' }} />
        </div>
        <span style={{ display: 'inline-block', fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--accent)', background: 'var(--accent-soft)', padding: '3px 10px', borderRadius: 999, marginBottom: 14 }}>{t('dashboard.reading')}</span>
        <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>{test.title}</h1>
        <p style={{ fontSize: 14, color: 'var(--text-2)', marginBottom: 28 }}>{t('reading.startSubtitle')}</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 28 }}>
          {[{ value: '40', label: t('reading.questions') }, { value: '60', label: t('reading.minutesFull') }, { value: '3', label: t('reading.passages') }].map(({ value, label }) => (
            <div key={label} style={{ padding: '12px 8px', background: 'var(--bg-soft)', borderRadius: 10, textAlign: 'center' }}>
              <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text)', fontVariantNumeric: 'tabular-nums' }}>{value}</div>
              <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 2 }}>{label}</div>
            </div>
          ))}
        </div>
        {found.kind === 'resume' || found.kind === 'expired' ? (
          <ResumeChoice answered={found.answered} startedAt={found.kind === 'resume' ? found.startedAt : null} total={READING_SECONDS} busy={starting}
            onExpire={onExpire} onContinue={onContinue} onRestart={onStart} />
        ) : (
          <button onClick={onStart} disabled={starting} style={{ opacity: starting ? 0.6 : 1, width: '100%', padding: '13px', borderRadius: 'var(--radius-btn)', fontSize: 14, fontWeight: 700, background: 'var(--accent)', color: 'var(--accent-fg)', border: 'none', cursor: 'pointer' }}>
            {t('reading.startTest')}
          </button>
        )}
      </div>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

// Embeddable Reading exam. Standalone route renders it via the wrapper below;
// the mock renders it with `mockId` + `onComplete(band)`: exam rules apply (one
// clock that a refresh doesn't stop, question bar, highlights and notes), and it
// reports its band instead of navigating to its own results page.
export function ReadingExam({ testId, mockId, onComplete }: { testId: string; mockId?: string; onComplete?: (band: number) => void }) {
  const { t } = useLanguage()
  const router = useRouter()

  const [test, setTest] = useState<IeltsTest | null>(null)
  const [sections, setSections] = useState<TestSection[]>([])
  const [questions, setQuestions] = useState<QuestionWithSection[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [started, setStarted] = useState(false)
  const [starting, setStarting] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(false)
  // Submit opens a check of all the answers first: one stray click on the
  // header button used to hand in an empty test (band 2.5) and, in the free
  // mock, burn the user's only Listening/Reading grade.
  const [reviewOpen, setReviewOpen] = useState(false)
  const [attemptId, setAttemptId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [tries, setTries] = useState(0)
  const [activePassage, setActivePassage] = useState(1)
  const isMobile = useIsMobile()
  // On phones the text/questions can't sit side-by-side — show one at a time via a toggle.
  const [mobileTab, setMobileTab] = useState<'passage' | 'questions'>('passage')
  const [activeQuestion, setActiveQuestion] = useState<string | null>(null)

  const containerRef = useRef<HTMLDivElement>(null)
  const startedAtRef = useRef<number | null>(null)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [flags, setFlags] = useState<number[]>([])
  const [marks, setMarks] = useState<Record<number, Mark[]>>({})
  // A test taken on its own: where its record is kept in this browser (null
  // until the student is known), what was found there when the page opened, and
  // whether the test is handed in (nothing is written after that).
  const storeId = useRef<string | null>(null)
  const [found, setFound] = useState<FoundProgress>({ kind: 'none' })
  const handedIn = useRef(false)
  /** This tab may write to the record: it is not handed in, and no other tab has started the test again. */
  const mine = () => !!storeId.current && !handedIn.current
    && sameAttempt(loadSection<TestProgress>(storeId.current, 'reading'), startedAtRef.current)
  const [leftWidth, setLeftWidth] = useState(50)
  const isResizing = useRef(false)

  useAbandonTracker({
    module: 'reading',
    testId,
    active: started && !submitting,
    getProgress: () => ({
      progressPct: questions.length
        ? Math.round((Object.keys(answers).length / questions.length) * 100)
        : 0,
      part: activePassage,
    }),
  })

  const startResize = useCallback((e: React.MouseEvent) => {
    isResizing.current = true
    e.preventDefault()
    const onMove = (e: MouseEvent) => {
      if (!isResizing.current || !containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      const newLeft = ((e.clientX - rect.left) / rect.width) * 100
      setLeftWidth(Math.min(75, Math.max(25, newLeft)))
    }
    // Both listeners come off on mouseup — the mousemove used to stay attached
    // for the page's lifetime, one more copy per drag.
    const onUp = () => {
      isResizing.current = false
      window.removeEventListener('mousemove', onMove)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp, { once: true })
  }, [])

  useEffect(() => {
    async function load() {
      try {
        const testData = await getTestById(testId)
        if (!testData) { setError(t('reading.testNotFound')); return }
        setTest(testData)

        const secs = await getSectionsByTestId(testId)
        // A paid test opened by a free account comes back without its sections.
        if (secs.length === 0 && !testData.is_free) { router.replace('/subscription?from=reading'); return }
        setSections(secs)

        const sectionIds = secs.map((s: TestSection) => s.id)
        const rawQ = await getTestQuestions(sectionIds)
        // A test with no questions cannot be taken, so it never opens as an empty sheet.
        if (rawQ.length === 0) { setFailed(true); return }

        const sectionMap = new Map(secs.map((s: TestSection) => [s.id, s]))
        const enriched: QuestionWithSection[] = rawQ.map((q: Question) => ({
          ...q,
          sectionNumber: sectionMap.get(q.section_id)?.section_number ?? 0,
          sectionTitle: sectionMap.get(q.section_id)?.title ?? '',
          passageText: sectionMap.get(q.section_id)?.instructions ?? '',
        }))
        setQuestions(enriched)
        if (enriched.length > 0) setActiveQuestion(enriched[0].id)
        // Mock: carry on from the saved moment instead of starting over.
        const saved = mockId ? loadSection<ReadingState>(mockId, 'reading') : {}
        if (saved.startedAt) {
          setAnswers(saved.answers ?? {})
          setFlags(saved.flags ?? [])
          setMarks(saved.marks ?? {})
          setAttemptId(saved.attemptId ?? null)
          startedAtRef.current = saved.startedAt
          setStartedAt(saved.startedAt)
          setStarted(true)
        }
        // On its own: the answers of an unfinished attempt wait in this browser.
        // The start screen offers to go on; it does not happen by itself.
        if (!mockId) {
          const uid = await getSessionUserId().catch(() => null)
          storeId.current = uid ? progressId(uid, testId) : null
          const kept = storeId.current ? foundProgress(loadSection<TestProgress>(storeId.current, 'reading'), READING_SECONDS, Date.now()) : { kind: 'none' as const }
          if (kept.kind === 'stale' && storeId.current) clearSections(storeId.current)
          setFound(kept)
        }
      } catch {
        setFailed(true)
      } finally {
        setLoading(false)
      }
    }
    load()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testId, tries])

  async function handleStart() {
    if (starting) return   // a second press would open a second attempt
    setStarting(true)
    let id: string | null = null
    try {
      const { user } = await getUser()
      if (!user) { router.push('/login'); return }
      id = await createAttempt(user.id, testId)
      if (id) setAttemptId(id)
    } catch { /* no-op */ } finally { setStarting(false) }
    const now = Date.now()
    startedAtRef.current = now
    setStartedAt(now)
    if (mockId) saveSection<ReadingState>(mockId, 'reading', { startedAt: now, attemptId: id })
    else if (storeId.current) {
      // "Start again" leaves the old attempt behind with its answers
      clearSections(storeId.current)
      saveSection<TestProgress>(storeId.current, 'reading', { startedAt: now, attemptId: id })
    }
    setFound({ kind: 'none' })
    setStarted(true)
  }

  // What the record in this browser says now. An old or empty one is dropped.
  function lookAgain(): { kept: Partial<TestProgress>; now: FoundProgress } {
    const kept = storeId.current ? loadSection<TestProgress>(storeId.current, 'reading') : {}
    const now = foundProgress(kept, READING_SECONDS, Date.now())
    if (now.kind === 'stale' && storeId.current) clearSections(storeId.current)
    return { kept, now: now.kind === 'stale' ? { kind: 'none' } : now }
  }
  // The clock on the start screen ran out while the student was looking at it.
  const recheck = () => setFound(lookAgain().now)

  // Go on with the attempt found in this browser: the same answers, the same
  // attempt, and the clock where it would be had the page never closed. If the
  // time is already over, the clock hands the answers in at once.
  function handleContinue() {
    // The start screen may have been open for a while: decide again by the clock
    // of this moment. If the time ran out meanwhile, the student first sees that
    // (and the choice to hand in or start again) instead of a test handed in by itself.
    const { kept, now } = lookAgain()
    if (now.kind === 'none' || !kept.startedAt) { setFound({ kind: 'none' }); return }
    if (now.kind !== found.kind) { setFound(now); return }
    setAnswers(kept.answers ?? {})
    setAttemptId(kept.attemptId ?? null)
    if (kept.part) setActivePassage(kept.part)
    startedAtRef.current = kept.startedAt
    setStartedAt(kept.startedAt)
    setFound({ kind: 'none' })
    setStarted(true)
  }

  useEffect(() => {
    if (mockId && started) saveSection<ReadingState>(mockId, 'reading', { answers, flags, marks })
  }, [mockId, started, answers, flags, marks])
  useEffect(() => {
    if (!mockId && started && mine()) saveSection<TestProgress>(storeId.current!, 'reading', { answers, part: activePassage })
  }, [mockId, started, answers, activePassage])

  const saveAnswer = useCallback(async (questionId: string, value: string) => {
    if (!attemptId) return
    try {
      await saveAnswerService(attemptId, questionId, value)
    } catch { /* silent */ }
  }, [attemptId])

  function setAnswer(questionId: string, value: string) {
    setAnswers(prev => ({ ...prev, [questionId]: value }))
    saveAnswer(questionId, value)
  }

  // The timer must call the LATEST handleSubmit. A useCallback would freeze a
  // stale closure (e.g. attemptId=null before any answer) and submit a broken
  // attempt when time runs out; a stable identity also stops the Timer's
  // effect from re-running on every answer change.
  const submitRef = useRef<() => void>(() => {})
  useEffect(() => { submitRef.current = handleSubmit })
  const handleTimeExpire = useCallback(() => { submitRef.current() }, [])
  const examLeft = useDeadline(mockId ? startedAt : null, READING_SECONDS, handleTimeExpire)

  const questionsRef = useRef<HTMLDivElement>(null)
  const openPart = useCallback((part: number) => { setActivePassage(part); setMobileTab('questions') }, [])
  const { current, jump, track } = useQuestionJump(questionsRef, openPart)
  const navQuestions: NavQuestion[] = questions.map(q => ({ id: q.id, number: q.question_number, part: q.sectionNumber }))

  async function handleSubmit() {
    if (submitting) return
    setSubmitting(true)
    // The timer can hand the test in while the check is open: the result or the retry notice must not sit behind it.
    setReviewOpen(false)
    setSubmitError(false)

    // On its own the test cannot last longer than its clock: time away after the
    // clock ran out (an attempt handed in later from the start screen) is not study time.
    const spent = startedAtRef.current ? Math.round((Date.now() - startedAtRef.current) / 1000) : undefined
    const durationSeconds = spent != null && !mockId ? Math.min(spent, READING_SECONDS) : spent

    // Grading is server-side: the browser never holds the correct answers and
    // the score can't be forged. We send only the user's answers.
    let band = 0
    let finalAttempt = attemptId

    try {
      const res = await fetch('/api/attempts/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ testId, skill: 'reading', answers, attemptId, durationSeconds }),
      })
      if (!res.ok) throw new Error(`grade failed: ${res.status}`)
      const data = await res.json()
      band = data.band ?? 0
      finalAttempt = data.attemptId ?? attemptId
      if (data.reaction && !mockId) {   // a mock has no results page to show it on
        try { sessionStorage.setItem(REACTION_STORAGE_KEY, JSON.stringify(data.reaction)) } catch { /* ignore */ }
      }
    } catch {
      // Never show a fake 0.0: keep the user on the test with a retry banner.
      // Grading is idempotent server-side, so retrying is always safe.
      setSubmitting(false)
      setSubmitError(true)
      return
    }

    if (mockId) { onComplete?.(band); return }
    // Handed in: the next opening of this test is a fresh one.
    const own = mine()
    handedIn.current = true
    if (own) clearSections(storeId.current!)
    // The result page reads the score from the saved attempt, so the address carries only its id.
    router.push(`/reading/${testId}/results?attempt=${finalAttempt ?? ''}`)
  }

  if (loading) return <SkTestStart />
  if (failed) return (
    <div className="card" style={{ maxWidth: 560, margin: 'auto', padding: 16 }}>
      <LoadError onRetry={() => { setFailed(false); setLoading(true); setTries(n => n + 1) }}>
        {!mockId && <button type="button" className="btn" onClick={() => router.back()}>{t('common.back')}</button>}
      </LoadError>
    </div>
  )
  if (error || !test) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 260, gap: 12 }}>
      <div role="alert" style={{ fontSize: 14, color: 'var(--danger)' }}>{error ?? t('reading.testNotFound')}</div>
      <button onClick={() => router.back()} style={{ fontSize: 13, color: 'var(--accent)', background: 'none', border: 'none', cursor: 'pointer' }}>{t('common.back')}</button>
    </div>
  )

  if (!started) return <StartScreen test={test} starting={starting} found={found} onStart={handleStart} onContinue={handleContinue} onExpire={recheck} />

  const passageQuestions = questions.filter(q => q.sectionNumber === activePassage)
  const currentPassage = sections.find(s => s.section_number === activePassage)
  const passageText = currentPassage?.instructions ?? ''
  const answeredCount = Object.values(answers).filter(Boolean).length
  const totalQuestions = questions.length

  function groupQuestions(qs: QuestionWithSection[]) {
    const groups: { label: string; questions: QuestionWithSection[] }[] = []
    let currentGroup: QuestionWithSection[] = []
    let currentType = ''
    let currentKey = ''
    // A new block starts when the type OR its instruction changes: two gap-fill
    // blocks in a row can have different word limits.
    for (const q of qs) {
      const key = `${q.question_type}|${q.question_text.match(/^\s*\[([\s\S]*?)\]/)?.[1] ?? ''}`
      if (key !== currentKey) {
        if (currentGroup.length > 0) groups.push({ label: getGroupLabel(currentType, currentGroup), questions: currentGroup })
        currentGroup = [q]
        currentType = q.question_type
        currentKey = key
      } else {
        currentGroup.push(q)
      }
    }
    if (currentGroup.length > 0) groups.push({ label: getGroupLabel(currentType, currentGroup), questions: currentGroup })
    return groups
  }

  function getGroupLabel(type: string, qs: QuestionWithSection[]) {
    const nums = `${t('reading.questions')} ${qs[0].question_number}${qs.length > 1 ? `-${qs[qs.length-1].question_number}` : ''}`
    if (type === 'true_false') return `${nums} — ${trueFalseChoices(qs[0].question_text).join(' / ')}`
    if (type === 'multiple_choice') return `${nums} — ${t('reading.gChoose')}`
    if (type === 'matching_headings') return `${nums} — ${t('reading.gHeadings')}`
    if (type === 'matching') return `${nums} — ${t('reading.gMatch')}`
    if (type === 'fill_blank') return `${nums} — ${t('reading.gComplete')}`
    return nums
  }

  const questionGroups = groupQuestions(passageQuestions)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <SubmitReview open={reviewOpen} questions={navQuestions} answers={answers} flags={flags} partLabel={t('reading.passage')}
        submitting={submitting} onJump={jump} onClose={() => setReviewOpen(false)}
        onSubmit={handleSubmit} />

      {/* Grading failed: retry banner */}
      {submitError && (
        <div role="alert" style={{ position: 'sticky', top: 0, zIndex: 60, display: 'flex', justifyContent: 'center' }}>
          <div style={{ marginTop: 6, padding: '8px 16px', borderRadius: 10, background: '#b3362a', color: '#fff', fontSize: 13, fontWeight: 600, boxShadow: 'var(--shadow-lg)', display: 'flex', alignItems: 'center', gap: 12 }}>
            {t('common.gradeFailed')}
            <button onClick={handleSubmit} disabled={submitting}
              style={{ padding: '4px 12px', borderRadius: 8, border: 'none', background: '#fff', color: '#b3362a', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
              {t('common.retry')}
            </button>
          </div>
        </div>
      )}

      {/* IELTS dark header */}
      <div style={{ background: 'var(--exam-bar)', color: '#fff', padding: '8px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 13, fontWeight: 700, minWidth: 0 }}>
          <span style={{ background: 'var(--exam-key)', color: '#001a55', padding: '3px 8px', borderRadius: 7, fontSize: 11, flexShrink: 0 }}>IELTS</span>
          {!isMobile && <>ielts.camp · {t('reading.practiceTag')}
          <span style={{ fontSize: 11, opacity: 0.7, fontWeight: 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{test?.title ?? ''}</span></>}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 10 : 14, flexShrink: 0 }}>
          {!isMobile && <span style={{ fontSize: 11, opacity: 0.7 }}>{answeredCount}/{totalQuestions} {t('reading.answered')}</span>}
          {mockId ? <ExamClock seconds={examLeft} announce /> : <Timer startedAt={startedAt} totalSeconds={READING_SECONDS} onExpire={handleTimeExpire} />}
          <button type="button" aria-haspopup="dialog" onClick={() => setReviewOpen(true)} disabled={submitting}
            style={{ padding: '5px 14px', background: 'var(--exam-btn)', color: '#fff', fontSize: 12, fontWeight: 700, borderRadius: 7, border: 'none', cursor: 'pointer', opacity: submitting ? 0.6 : 1 }}>
            {submitting ? t('reading.submitting') : t('reading.reviewSubmit')}
          </button>
        </div>
      </div>

      {/* Mobile: toggle between text and questions (no room for a split pane) */}
      {isMobile && (
        <div style={{ display: 'flex', flexShrink: 0, padding: '8px 12px', gap: 6, background: 'var(--bg-elev)', borderBottom: '1px solid var(--border)' }}>
          {([['passage', t('reading.readingPassage')], ['questions', t('reading.questions')]] as const).map(([key, label]) => {
            const on = mobileTab === key
            return (
              <button key={key} onClick={() => setMobileTab(key)} style={{
                flex: 1, padding: '9px 0', fontSize: 13, fontWeight: 700, borderRadius: 8, cursor: 'pointer',
                border: 'none', background: on ? 'var(--accent)' : 'var(--bg)',
                color: on ? 'var(--accent-fg)' : 'var(--text-2)',
              }}>
                {key === 'questions' ? `${label} (${answeredCount}/${totalQuestions})` : label}
              </button>
            )
          })}
        </div>
      )}

      {/* Split pane */}
      <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', flex: 1, minHeight: 0 }} ref={containerRef}>
        {/* Passage (left) */}
        <div style={{
          width: isMobile ? '100%' : `${leftWidth}%`,
          display: isMobile && mobileTab !== 'passage' ? 'none' : 'flex',
          flexDirection: 'column', minWidth: 0, minHeight: 0, flex: isMobile ? 1 : undefined, background: 'var(--bg-elev)',
          borderRight: isMobile ? 'none' : '2px solid var(--border)',
        }}>
          <div style={{ padding: isMobile ? '12px 16px' : '16px 24px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 4 }}>
              {t('reading.readingPassage')} {activePassage}
            </div>
            <h2 style={{ fontSize: 15, fontWeight: 700, margin: 0, color: 'var(--text)' }}>{currentPassage?.title}</h2>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: isMobile ? '14px 16px 24px' : '16px 24px' }}>
            {mockId
              ? <AnnotatedPassage key={activePassage} text={passageText} marks={marks[activePassage] ?? []} onChange={next => setMarks(prev => ({ ...prev, [activePassage]: next }))} />
              : <PassageText text={passageText} />}
          </div>
        </div>

        {/* Drag divider — desktop only */}
        {!isMobile && (
          <div onMouseDown={startResize} role="separator" aria-orientation="vertical" tabIndex={0}
            aria-label={t('qnav.paneWidth')} aria-valuenow={Math.round(leftWidth)} aria-valuemin={25} aria-valuemax={75}
            onKeyDown={paneKeys(leftWidth, setLeftWidth)}
            style={{ width: 6, background: 'var(--border)', cursor: 'col-resize', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ width: 3, height: 40, borderRadius: 999, background: 'var(--border-strong)' }}/>
          </div>
        )}

        {/* Questions (right) */}
        <div style={{
          width: isMobile ? '100%' : `${100 - leftWidth}%`,
          display: isMobile && mobileTab !== 'questions' ? 'none' : 'flex',
          flexDirection: 'column', minWidth: 0, minHeight: 0, flex: isMobile ? 1 : undefined, background: 'var(--bg-elev)',
        }}>
          <div ref={questionsRef} onFocusCapture={track} onClickCapture={track} style={{ flex: 1, overflowY: 'auto', padding: isMobile ? '16px 16px 24px' : '20px 24px', display: 'flex', flexDirection: 'column', gap: 24 }}>
            {questionGroups.map((group, gi) => (
              <div key={gi}>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 10, paddingBottom: 8, borderBottom: '1px solid var(--border)' }}>
                  {group.label}
                </div>
                <BlockInstruction question={group.questions[0]} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  {groupMultiSelect(group.questions).map(item => {
                    if (item.kind === 'multi') {
                      return (
                        <div key={item.questions[0].id} data-q={item.questions.map(q => q.question_number).join(' ')}>
                          <MultiSelectQuestion
                            questions={item.questions}
                            answers={answers}
                            onChange={setAnswer}
                            revealed={false}
                          />
                        </div>
                      )
                    }
                    const q = item.question
                    return (
                      <div key={q.id} data-q={q.question_number}
                        onClick={() => setActiveQuestion(q.id)}
                        style={{
                          padding: '14px 16px', borderRadius: 10, border: `1px solid ${activeQuestion === q.id ? 'var(--accent)' : 'transparent'}`,
                          background: activeQuestion === q.id ? 'var(--accent-soft)' : 'transparent',
                          cursor: 'pointer', transition: 'all .15s',
                        }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                          <span style={{
                            width: 22, height: 22, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 11, fontWeight: 700, flexShrink: 0,
                            background: answers[q.id] ? 'var(--accent)' : 'var(--bg-soft)',
                            color: answers[q.id] ? 'var(--accent-fg)' : 'var(--text-3)',
                          }}>
                            {q.question_number}
                          </span>
                        </div>
                        <ReadingQuestion question={q} answer={answers[q.id] ?? ''} onChange={v => setAnswer(q.id, v)} />
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Passage navigation bottom bar — same style as listening */}
      {mockId ? (
        <ExamQuestionNav questions={navQuestions} answers={answers} flags={flags} current={current} activePart={activePassage}
          partLabel={t('mockExam.part')} onJump={jump} onOpenPart={part => { const q = navQuestions.find(x => x.part === part); if (q) jump(q) }}
          onToggleFlag={n => setFlags(f => f.includes(n) ? f.filter(x => x !== n) : [...f, n])} />
      ) : (
      <div style={{
        flexShrink: 0,
        background: 'color-mix(in srgb, var(--bg-elev) 92%, transparent)',
        backdropFilter: 'blur(20px)',
        borderTop: '1px solid var(--border)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}>
        <div style={{ display: 'flex' }}>
          {sections.map(sec => {
            const secQs = questions.filter(q => q.sectionNumber === sec.section_number)
            const done = secQs.filter(q => answers[q.id]).length
            const allDone = done === secQs.length && secQs.length > 0
            const active = activePassage === sec.section_number
            return (
              <button key={sec.id} type="button" aria-current={active ? 'true' : undefined} onClick={() => setActivePassage(sec.section_number)} style={{
                flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
                padding: '12px 8px',
                borderTop: `2px solid ${active ? 'var(--accent)' : 'transparent'}`,
                background: active ? 'var(--accent-soft)' : 'transparent',
                cursor: 'pointer', transition: 'all .15s',
              }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: active ? 'var(--accent)' : 'var(--text-2)' }}>
                  {t('reading.passage')} {sec.section_number}
                </span>
                <span style={{ fontSize: 11, marginTop: 2, fontVariantNumeric: 'tabular-nums', color: allDone || active ? 'var(--accent)' : 'var(--text-2)' }}>
                  {done}/{secQs.length}
                </span>
              </button>
            )
          })}
        </div>
      </div>
      )}
    </div>
  )
}

// Standalone /reading/[testId] route — full experience that navigates to results.
export default function ReadingTestPage() {
  const params = useParams<{ testId: string }>()
  return <ReadingExam testId={params.testId} />
}