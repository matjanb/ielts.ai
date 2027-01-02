'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { PassageText } from '@/components/test/PassageText'
import { useIsMobile } from '@/lib/hooks/useIsMobile'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { loadAttemptReview, type AttemptReview } from '@/lib/services/review'
import { findMistakes, type Mistake } from '@/lib/utils/mistakes'
import { marksForQuotes } from '@/lib/utils/passage'
import { TestImage } from '@/components/ui/TestImage'

type Skill = 'reading' | 'listening'

/**
 * "Work on your mistakes": a button that opens the wrong and empty answers of a
 * handed-in test one by one. With nothing to correct it shows a line of praise.
 */
export function MistakeReview({ review, skill, label }: { review: AttemptReview; skill: Skill; label?: string }) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const mistakes = useMemo(() => findMistakes(review.questions, review.answers, review.correctAnswers), [review])

  return (
    <div className="card" style={{ padding: '18px 20px', marginBottom: 20, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
      <div style={{ flex: '1 1 200px', minWidth: 0 }}>
        {label && <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginBottom: 2 }}>{label}</div>}
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: 'var(--text-2)' }}>
          {mistakes.length === 0 ? t('mistakes.none') : t('mistakes.sub', { n: String(mistakes.length) })}
        </p>
      </div>
      {mistakes.length > 0 && (
        <button type="button" onClick={() => setOpen(true)} style={{
          minHeight: 44, padding: '0 22px', borderRadius: 'var(--radius-btn)', border: 'none', cursor: 'pointer',
          background: 'var(--accent)', color: 'var(--accent-fg)', fontSize: 14, fontWeight: 700,
        }}>{t('mistakes.button')}</button>
      )}
      {open && <ReviewDialog mistakes={mistakes} review={review} skill={skill} onClose={() => setOpen(false)} />}
    </div>
  )
}

/** The same for a page that has only the attempt (the end of a mock). */
export function AttemptMistakes({ testId, attemptId, skill, label }: { testId: string; attemptId: string; skill: Skill; label: string }) {
  const { t } = useLanguage()
  const [review, setReview] = useState<AttemptReview | null>(null)
  const [failed, setFailed] = useState(false)
  const [round, setRound] = useState(0)

  useEffect(() => {
    let alive = true
    loadAttemptReview(testId, attemptId)
      .then(r => { if (alive) { setReview(r); setFailed(false) } })
      .catch(() => { if (alive) setFailed(true) })
    return () => { alive = false }
  }, [testId, attemptId, round])

  if (review) return <MistakeReview review={review} skill={skill} label={label} />
  return failed ? <MistakesFailed onRetry={() => setRound(n => n + 1)} /> : null
}

export function MistakesFailed({ onRetry }: { onRetry: () => void }) {
  const { t } = useLanguage()
  return (
    <p style={{ margin: '0 0 20px', fontSize: 13.5, color: 'var(--text-2)' }}>
      {t('mistakes.failed')}{' '}
      <button type="button" onClick={onRetry} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--accent)', textDecoration: 'underline', cursor: 'pointer', fontSize: 'inherit' }}>{t('common.retry')}</button>
    </p>
  )
}

function ReviewDialog({ mistakes, review, skill, onClose }: { mistakes: Mistake[]; review: AttemptReview; skill: Skill; onClose: () => void }) {
  const { t } = useLanguage()
  const isMobile = useIsMobile()
  const dialog = useRef<HTMLDialogElement>(null)
  const passageBox = useRef<HTMLDivElement>(null)
  const questionBox = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const mistake = mistakes[at]
  const [first] = mistake.questions
  const marks = useMemo(() => marksForQuotes(first.passage, mistake.questions.flatMap(q => review.explanations[q.id]?.quotes ?? [])), [first.passage, mistake, review])

  useEffect(() => { dialog.current?.showModal() }, [])

  // Bring the proof into view; with nothing to show, start from the top.
  useEffect(() => {
    questionBox.current?.scrollTo({ top: 0 })
    const box = passageBox.current
    if (!box) return
    const mark = box.querySelector('mark')
    const top = mark ? box.scrollTop + mark.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 4 : 0
    // A jump, not a glide: the next proof can be thousands of pixels away.
    box.scrollTo({ top })
  }, [at, marks, isMobile])

  // The focused button may belong to the question that has just gone; without this the arrow keys stop working.
  useEffect(() => {
    if (!dialog.current?.contains(document.activeElement)) dialog.current?.focus()
  }, [at])

  const last = at === mistakes.length - 1
  const step = (to: number) => setAt(Math.min(mistakes.length - 1, Math.max(0, to)))
  const numbers = mistake.questions.map(q => q.question_number)
  const pane = { overflowY: 'auto', minHeight: 0, padding: isMobile ? '14px 16px 20px' : '22px 28px 32px' } as const
  const nav = { minHeight: 44, padding: '0 20px', borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: 'pointer' } as const

  return (
    <dialog ref={dialog} tabIndex={-1} onClose={onClose} aria-labelledby="mistakes-title"
      onKeyDown={e => { if (e.key === 'ArrowLeft') step(at - 1); if (e.key === 'ArrowRight') step(at + 1) }}
      style={{ width: '100vw', height: '100dvh', maxWidth: 'none', maxHeight: 'none', margin: 0, padding: 0, border: 'none', outline: 'none', background: 'var(--bg)', color: 'var(--text)' }}>
      <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <header style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 12, padding: isMobile ? '8px 16px' : '10px 28px', borderBottom: '1px solid var(--border)', background: 'var(--bg-elev)' }}>
          <h2 id="mistakes-title" style={{ margin: 0, fontSize: 15, fontWeight: 700, flex: 1, minWidth: 0 }}>{t('mistakes.button')}</h2>
          <button type="button" onClick={() => dialog.current?.close()} style={{ ...nav, padding: '0 14px', border: '1px solid var(--border-strong)', background: 'transparent', color: 'var(--text)' }}>{t('mistakes.close')}</button>
        </header>

        <div style={{
          flex: 1, minHeight: 0, display: 'grid',
          ...(skill === 'listening' ? { gridTemplateRows: 'minmax(0, 1fr)', gridTemplateColumns: 'minmax(0, 760px)', justifyContent: 'center' }
            : isMobile ? { gridTemplateRows: 'minmax(0, 42fr) minmax(0, 58fr)' }
              : { gridTemplateRows: 'minmax(0, 1fr)', gridTemplateColumns: 'minmax(0, 1fr) minmax(360px, 0.8fr)' }),
        }}>
          {skill === 'reading' && (
            <div ref={passageBox} lang="en" tabIndex={0} role="region" aria-label={t('mistakes.passage')} style={{ ...pane, ...(isMobile ? { borderBottom: '1px solid var(--border-strong)' } : { borderRight: '1px solid var(--border)' }) }}>
              <PassageText text={first.passage} marks={marks} />
            </div>
          )}
          <div ref={questionBox} style={pane} aria-live="polite">
            <Question key={at} mistake={mistake} review={review} skill={skill} place={`${t(skill === 'reading' ? 'reading.passage' : 'listening.section')} ${first.sectionNumber} · ${t('mistakes.question', { n: numbers.join(', ') })}`} />
          </div>
        </div>

        <footer style={{ flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: isMobile ? '10px 16px' : '12px 28px', borderTop: '1px solid var(--border)', background: 'var(--bg-elev)' }}>
          <button type="button" disabled={at === 0} onClick={() => step(at - 1)} style={{ ...nav, border: '1px solid var(--border-strong)', background: 'transparent', color: 'var(--text)', opacity: at === 0 ? 0.4 : 1, cursor: at === 0 ? 'default' : 'pointer' }}>{t('mistakes.back')}</button>
          <span style={{ fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: 'var(--text-2)' }}>{t('mistakes.counter', { n: String(at + 1), total: String(mistakes.length) })}</span>
          <button type="button" onClick={() => (last ? dialog.current?.close() : step(at + 1))} style={{ ...nav, border: 'none', background: 'var(--accent)', color: 'var(--accent-fg)' }}>{t(last ? 'mistakes.done' : 'mistakes.next')}</button>
        </footer>
      </div>
    </dialog>
  )
}

function Question({ mistake, review, skill, place }: { mistake: Mistake; review: AttemptReview; skill: Skill; place: string }) {
  const { t, language } = useLanguage()
  const notes = mistake.questions.flatMap(q => {
    const own = review.explanations[q.id]
    return own ? [{ id: q.id, key: review.correctAnswers[q.id], text: own.note[language] ?? own.note.en, quotes: own.quotes, from: own.audioFrom, audio: q.audioUrl }] : []
  })
  return (
    <>
      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-3)' }}>{place}</div>
      <div lang="en">
        {mistake.context && <p style={{ margin: '10px 0 0', fontSize: 13.5, fontWeight: 600, color: 'var(--text-2)' }}>{mistake.context}</p>}
        {mistake.instruction && <p style={{ margin: '10px 0 0', fontSize: 13, lineHeight: 1.5, color: 'var(--text-3)' }}>{mistake.instruction}</p>}
        <p style={{ margin: '10px 0 0', fontSize: 16.5, fontWeight: 600, lineHeight: 1.5 }}>{mistake.text}</p>
        {mistake.image && (
          <TestImage src={mistake.image} alt="" maxHeight="44dvh" style={{ marginTop: 14, borderRadius: 10 }} />
        )}
        {mistake.choices.length > 0 && (
          <ul style={{ listStyle: 'none', margin: '12px 0 0', padding: 0, display: 'grid', gap: 6 }}>
            {mistake.choices.map(o => <li key={o.key} style={{ fontSize: 14.5, lineHeight: 1.5, color: 'var(--text-2)' }}><b>{o.key}.</b> {o.label}</li>)}
          </ul>
        )}
      </div>

      <dl style={{ margin: '18px 0 0', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 10 }}>
        <Row title={t('mistakes.yourAnswer')}>
          {mistake.given.length === 0
            ? <span style={{ color: 'var(--text-3)' }}>{t('mistakes.noAnswer')}</span>
            : mistake.given.map((a, i) => <Answer key={i} right={a.right}>{a.text}</Answer>)}
        </Row>
        <Row title={t('mistakes.correctAnswer')}>
          {mistake.correct.map((a, i) => <Answer key={i} right>{a}</Answer>)}
        </Row>
      </dl>

      {/* said in words, so the card does not just end */}
      {notes.length === 0 && <p style={{ margin: '16px 0 0', fontSize: 13.5, color: 'var(--text-3)' }}>{t('mistakes.noNote')}</p>}
      {notes.length > 0 && (
        <section style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
          <h3 style={{ margin: '0 0 6px', fontSize: 14, fontWeight: 700 }}>{t('mistakes.why')}</h3>
          {notes.map(n => (
            <div key={n.id} style={{ marginBottom: 12 }}>
              <p style={{ margin: '0 0 8px', fontSize: 15, lineHeight: 1.6 }}>
                {notes.length > 1 && <b>{n.key}. </b>}{n.text}
              </p>
              {skill === 'listening' && n.quotes.length > 0 && <Excerpt quotes={n.quotes} audio={n.audio} from={n.from} />}
            </div>
          ))}
        </section>
      )}
    </>
  )
}

/** The words of the recording that prove the answer, and a button that plays them. */
function Excerpt({ quotes, audio, from }: { quotes: string[]; audio: string | null; from?: number | null }) {
  const { t } = useLanguage()
  const player = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  // A little earlier, so that the first word is not missed.
  const start = Math.max(0, (from ?? 0) - 2)
  const toggle = () => {
    const el = player.current
    if (!el) return
    if (playing) { el.pause(); return }
    setFailed(false)
    // One recording at a time: a "choose two" question has two excerpts.
    document.querySelectorAll('audio').forEach(other => { if (other !== el) other.pause() })
    // A recording that failed once is not asked for again until it is loaded anew.
    if (el.error) el.load()
    el.currentTime = start
    // Safari forgets a place that was set before it knew the length of the recording.
    if (el.readyState === 0) el.addEventListener('loadedmetadata', () => { el.currentTime = start }, { once: true })
    el.play().catch(err => { if (err?.name !== 'AbortError') setFailed(true) })
  }
  return (
    <div style={{ background: 'var(--bg-soft)', borderRadius: 10, padding: '12px 14px' }}>
      <div style={{ fontSize: 12.5, color: 'var(--text-3)', marginBottom: 4 }}>{t('mistakes.recording')}</div>
      <p lang="en" style={{ margin: 0, fontSize: 15, lineHeight: 1.6 }}>{quotes.join(' ')}</p>
      {audio && from != null && (
        <>
          <audio ref={player} src={audio} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)}
            onError={() => { setPlaying(false); setFailed(true) }} />
          <button type="button" onClick={toggle} style={{ marginTop: 10, minHeight: 44, padding: '0 18px', borderRadius: 10, border: '1px solid var(--border-strong)', background: 'transparent', color: 'var(--text)', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
            {playing ? t('mistakes.stop') : t('mistakes.listen', { time: `${Math.floor(start / 60)}:${String(Math.floor(start % 60)).padStart(2, '0')}` })}
          </button>
          {failed && <p role="alert" style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--danger)' }}>{t('mistakes.audioFailed')}</p>}
        </>
      )}
    </div>
  )
}

function Row({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div style={{ background: 'var(--bg-soft)', borderRadius: 10, padding: '10px 14px' }}>
      <dt style={{ fontSize: 12.5, color: 'var(--text-3)', marginBottom: 2 }}>{title}</dt>
      <dd style={{ margin: 0, fontSize: 15, fontWeight: 600, lineHeight: 1.5 }}>{children}</dd>
    </div>
  )
}

/** The sign says right or wrong too, so colour is not the only clue. */
function Answer({ right, children }: { right: boolean; children: ReactNode }) {
  return <div lang="en" style={{ overflowWrap: 'anywhere' }}><span aria-hidden style={{ color: right ? 'var(--good)' : 'var(--danger)', marginRight: 8 }}>{right ? '✓' : '✕'}</span>{children}</div>
}
