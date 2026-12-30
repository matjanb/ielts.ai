'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Mic } from 'lucide-react'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { useIsMobile } from '@/lib/hooks/useIsMobile'
import { redirectToPaywallOn403 } from '@/lib/paywall'
import { createClient } from '@/lib/supabase/client'
import { CUE_CARDS, type CueCard } from '@/lib/ielts/cueCards'
import { metricsFromSegments, type FluencyMetrics } from '@/lib/ielts/fluency'
import type { SpeechSegment } from '@/lib/utils/wavEncode'
import { loadSection, saveSection } from '@/lib/mock/section'
import { countWords } from '@/lib/ielts/wordCount'
import {
  MIN_SPEAKING_WORDS, PREP_SECONDS, SILENT_BAND, TALK_SECONDS, direction, micIsOn, nextStep, partOf, resumeDirection, type SpeakingStage,
} from '@/lib/mock/speaking'
import { ExaminerOrb, type OrbMode } from '@/components/speaking/ExaminerOrb'
import { useExaminerCall, type ExaminerEvent } from '@/lib/speaking/useExaminerCall'
import { ExamClock } from './ExamClock'
import { Sk, SkLines } from '@/components/ui/Skeleton'

/** One line of the interview. Speech segments give the pauses inside an answer. */
interface Line { role: 'examiner' | 'candidate'; part: 1 | 2 | 3; text: string; id?: string; segments?: SpeechSegment[] }
interface Payload { sessionId: string; durationMinutes: number; turns: object[]; audioPath?: string; fluencyMetrics: FluencyMetrics | null }
interface SpeakingState {
  card: number; sessionId: string; stage: SpeakingStage; total: number; inStage: number
  prepStartedAt: number; lines: Line[]; notes: string
  payload: Payload; submittedAt: number
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

function buildTurns(lines: Line[], card: CueCard) {
  const merged: { part: 1 | 2 | 3; question: string; answer: string; segments: SpeechSegment[] }[] = []
  let question = ''
  for (const line of lines) {
    if (line.role === 'examiner') { question = line.text; continue }
    if (!line.text.trim()) continue
    const last = merged[merged.length - 1]
    // A pause splits one answer into several lines: no question between them.
    if (!question && last?.part === line.part) {
      last.answer += ` ${line.text.trim()}`
      last.segments.push(...line.segments ?? [])
    } else {
      merged.push({ part: line.part, question: line.part === 2 && last?.part !== 2 ? card.topic : question, answer: line.text.trim(), segments: [...line.segments ?? []] })
    }
    question = ''
  }
  return merged.map(({ segments, ...turn }) => ({ ...turn, ...metricsFromSegments(segments, countWords(turn.answer)) }))
}

/** The Speaking interview under exam rules. The page keeps the time, the examiner follows it. */
export function MockSpeaking({ mockId, onComplete }: { mockId: string; onComplete: (band: number) => void }) {
  const { t } = useLanguage()
  const [saved] = useState(() => loadSection<SpeakingState>(mockId, 'speaking'))
  const [phase, setPhase] = useState<'intro' | 'live' | 'grading'>(saved.payload ? 'grading' : 'intro')
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState('')
  const [resumed, setResumed] = useState(saved.stage != null)

  const grade = useCallback(async (payload: Payload, lookFirst: boolean) => {
    setPhase('grading'); setError('')
    const words = payload.turns.reduce((n: number, tn) => n + countWords((tn as { answer: string }).answer), 0)
    if (words < MIN_SPEAKING_WORDS) { onComplete(SILENT_BAND); return }
    try {
      // Reloaded while the answers were being marked: the server goes on without
      // us, so wait for its result before paying for a second one.
      if (lookFirst) {
        const since = loadSection<SpeakingState>(mockId, 'speaking').submittedAt ?? 0
        const giveUpAt = Math.min(since + 150_000, Date.now() + 150_000)
        do {
          const { data } = await createClient().from('speaking_submissions').select('band_score')
            .gte('created_at', new Date(since).toISOString()).order('created_at', { ascending: false }).limit(1)
          if (data?.[0]?.band_score != null) { onComplete(Number(data[0].band_score)); return }
          if (Date.now() < giveUpAt) await wait(5000)
        } while (Date.now() < giveUpAt)
      }
      const res = await fetch('/api/ai/speaking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, topic: 'Mock test interview' }),
      })
      if (redirectToPaywallOn403(res)) return
      const data = await res.json().catch(() => ({}))
      if (!res.ok || typeof data.band_score !== 'number') throw new Error(data.error ?? t('mockExam.gradeFailed'))
      onComplete(data.band_score)
    } catch (e) {
      setError(e instanceof Error && !(e instanceof TypeError) ? e.message : t('wtest.networkError'))
    }
  }, [mockId, onComplete, t])

  // Finished before a refresh: only the grade is missing.
  const resumedGrade = useRef(false)
  useEffect(() => {
    if (!saved.payload || resumedGrade.current) return
    resumedGrade.current = true
    const payload = saved.payload
    queueMicrotask(() => grade(payload, true))
  }, [saved, grade])

  if (phase === 'live') {
    return (
      <Interview key={attempt} mockId={mockId}
        onDone={payload => { saveSection<SpeakingState>(mockId, 'speaking', { payload, submittedAt: Date.now() }); grade(payload, false) }}
        onFail={message => { setError(message); setResumed(loadSection<SpeakingState>(mockId, 'speaking').stage != null); setPhase('intro') }} />
    )
  }

  const button = { minHeight: 48, width: '100%', border: 'none', borderRadius: 'var(--radius-btn)', background: 'var(--accent)', color: 'var(--accent-fg)', fontSize: 15, fontWeight: 700, cursor: 'pointer' } as const
  if (phase === 'grading') {
    return (
      <div className="card" style={{ width: 'calc(100% - 32px)', maxWidth: 480, margin: 'auto', padding: 36, textAlign: 'center' }}>
        {error ? (
          <>
            <p role="alert" style={{ margin: '0 0 20px', lineHeight: 1.6, color: 'var(--text)' }}>{error}</p>
            <button type="button" style={button} onClick={() => { const p = loadSection<SpeakingState>(mockId, 'speaking').payload; if (p) grade(p, false) }}>{t('common.retry')}</button>
          </>
        ) : (
          <div role="status" style={{ color: 'var(--text)' }}>
            <p style={{ margin: '0 0 22px' }}>{t('speak.scoring')}</p>
            <Sk w={96} h={56} r={14} style={{ margin: '0 auto 22px' }} /><SkLines n={3} />
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="card" style={{ width: 'calc(100% - 32px)', maxWidth: 480, margin: 'auto', padding: 36, textAlign: 'center' }}>
      <span style={{ width: 56, height: 56, borderRadius: 16, background: 'var(--accent-soft)', color: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}><Mic size={26} /></span>
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 10px', color: 'var(--text)' }}>{t('dashboard.speaking')}</h1>
      <p style={{ fontSize: 14.5, lineHeight: 1.6, color: 'var(--text-2)', margin: '0 0 24px' }}>{t(resumed ? 'mockExam.speakingResume' : 'mockExam.speakingIntro')}</p>
      {error && <p role="alert" style={{ fontSize: 14, lineHeight: 1.5, color: 'var(--danger)', margin: '0 0 16px' }}>{error}</p>}
      <button type="button" style={button} onClick={() => {
        if (!resumed) saveSection<SpeakingState>(mockId, 'speaking', { card: Math.floor(Math.random() * CUE_CARDS.length), sessionId: crypto.randomUUID() })
        setError(''); setAttempt(n => n + 1); setPhase('live')
      }}>{t(resumed ? 'mockExam.continue' : 'mockExam.start')}</button>
    </div>
  )
}

function Interview({ mockId, onDone, onFail }: { mockId: string; onDone: (payload: Payload) => void; onFail: (message: string) => void }) {
  const { t } = useLanguage()
  const isMobile = useIsMobile()
  const [saved] = useState(() => loadSection<SpeakingState>(mockId, 'speaking'))
  const cardIndex = saved.card ?? 0
  const card = CUE_CARDS[cardIndex]

  const [view, setView] = useState({ stage: saved.stage ?? 'part1' as SpeakingStage, left: 0, speaking: false, busy: true })
  const [notes, setNotes] = useState(saved.notes ?? '')
  const [finishing, setFinishing] = useState(false)

  // The interview itself lives outside React: it changes many times a second.
  const run = useRef({
    stage: saved.stage ?? 'part1' as SpeakingStage,
    total: saved.total ?? 0, inStage: saved.inStage ?? 0, prepStartedAt: saved.prepStartedAt ?? 0,
    lines: saved.lines ?? [] as Line[],
    open: false, tickAt: 0, savedAt: 0,
    busy: false, busySince: 0, responding: false,
    speaking: false, spokeOver: false, quietSince: 0,
    answered: false, spoke: false, nudges: 0, mic: true,
    cutPart: null as 1 | 2 | 3 | null, // where a sentence that was cut off belongs
  })
  const tickRef = useRef<() => void>(() => {})

  const onEvent = useCallback((event: ExaminerEvent) => {
    const r = run.current
    const now = Date.now()
    const free = () => { r.busy = false; r.responding = false; r.quietSince = now }
    switch (event.type) {
      case 'input_audio_buffer.speech_started':
        if (r.mic) { r.speaking = true; r.spoke = true; r.spokeOver = r.busy }
        break
      case 'input_audio_buffer.speech_stopped':
        if (r.speaking) { r.speaking = false; r.quietSince = now }
        break
      case 'input_audio_buffer.committed':
        r.lines.push({ role: 'candidate', part: r.cutPart ?? partOf(r.stage), text: '', id: event.item_id, segments: claimRef.current() })
        r.cutPart = null
        // A word thrown in while the examiner was talking is not an answer.
        if (r.mic && !(r.spokeOver && r.busy)) { r.answered = true; if (r.stage !== 'talk') r.nudges = 0 }
        break
      case 'conversation.item.input_audio_transcription.completed': {
        const line = r.lines.find(l => l.id === event.item_id)
        if (line) line.text = event.transcript?.trim() ?? ''
        break
      }
      case 'response.created': r.responding = true; break
      case 'response.output_audio_transcript.done':
        if (event.transcript?.trim()) r.lines.push({ role: 'examiner', part: partOf(r.stage), text: event.transcript.trim() })
        break
      case 'output_audio_buffer.started': r.busy = r.responding = true; r.busySince = now; break
      // "cleared" comes instead of "stopped" when the candidate talks over the examiner.
      case 'output_audio_buffer.stopped':
      case 'output_audio_buffer.cleared': free(); break
      case 'response.done':
        if (event.response?.status && event.response.status !== 'completed') free()
        break
    }
    tickRef.current()
  }, [])

  const say = useCallback((send: (event: object) => void, text?: string) => {
    const r = run.current
    r.busy = true; r.busySince = Date.now(); r.responding = false; r.answered = false
    if (text) send({ type: 'conversation.item.create', item: { type: 'message', role: 'system', content: [{ type: 'input_text', text }] } })
    send({ type: 'response.create' })
  }, [])

  const { connected, failure, audioRef, localAnalyserRef, remoteAnalyserRef, send, setMic, claimSegments, finish } = useExaminerCall({
    url: `/api/ai/realtime/connect?card=${cardIndex}`,
    onEvent,
    onOpen: open => {
      const r = run.current
      r.open = true; r.tickAt = r.quietSince = Date.now()
      if (saved.stage == null) { say(open, direction('hello')); return }
      if (r.stage === 'card' || r.stage === 'begin' || r.stage === 'close') { say(open, direction(r.stage)); return }
      if (r.stage === 'prep' || r.stage === 'done') return
      say(open, resumeDirection(r.stage, r.lines.map(l => `${l.role}: ${l.text}`).join('\n')))
    },
  })
  const claimRef = useRef(claimSegments)

  useEffect(() => {
    const complete = async () => {
      setFinishing(true)
      const r = run.current
      const recording = await finish(saved.sessionId ?? crypto.randomUUID())
      onDone({ sessionId: saved.sessionId ?? '', durationMinutes: Math.max(1, Math.round(r.total / 60)), turns: buildTurns(r.lines, card), ...recording })
    }

    tickRef.current = () => {
      const r = run.current
      if (!r.open || r.stage === 'done') return
      const now = Date.now()
      const passed = (now - r.tickAt) / 1000
      r.tickAt = now
      r.total += passed
      r.inStage = r.stage === 'prep' ? (now - r.prepStartedAt) / 1000 : r.inStage + passed
      // The end of the examiner's speech was never announced: don't wait for ever.
      if (r.busy && now - r.busySince > (r.responding ? 45_000 : 12_000)) { r.busy = false; r.quietSince = now }

      const step = nextStep({
        stage: r.stage, total: r.total, inStage: r.inStage, examinerBusy: r.busy, answered: r.answered, spoke: r.spoke, nudges: r.nudges,
        quiet: r.speaking || r.busy ? 0 : (now - r.quietSince) / 1000,
      })
      if (step && 'say' in step) {
        if (step.say !== 'reply') r.nudges += 1
        say(send, step.say === 'reply' ? undefined : direction(step.say))
      } else if (step) {
        const cutOff = r.speaking
        if (cutOff) r.cutPart = partOf(r.stage)
        r.stage = step.go; r.inStage = 0; r.answered = false; r.spoke = false; r.nudges = 0; r.quietSince = now
        // Stopped in the middle of a sentence: keep what was said.
        if (cutOff) { setMic(false); r.mic = false; r.speaking = false; send({ type: 'input_audio_buffer.commit' }) }
        if (step.go === 'prep') r.prepStartedAt = now
        if (step.go === 'card' || step.go === 'begin' || step.go === 'round' || step.go === 'part3' || step.go === 'close') say(send, direction(step.go))
      }

      const mic = micIsOn(r.stage, r.busy) && !(r.busy && !r.mic)
      if (mic !== r.mic) { r.mic = mic; setMic(mic); if (!mic) r.speaking = false }

      const left = r.stage === 'prep' ? PREP_SECONDS - r.inStage : r.stage === 'talk' ? TALK_SECONDS - r.inStage : 0
      setView(old => {
        const next = { stage: r.stage, left: Math.max(0, Math.ceil(left)), speaking: r.speaking, busy: r.busy }
        return old.stage === next.stage && old.left === next.left && old.speaking === next.speaking && old.busy === next.busy ? old : next
      })
      if (now - r.savedAt > 1000 || step) {
        r.savedAt = now
        saveSection<SpeakingState>(mockId, 'speaking', { stage: r.stage, total: r.total, inStage: r.inStage, prepStartedAt: r.prepStartedAt, lines: r.lines })
      }
      if (r.stage === 'done') void complete()
    }
    const id = setInterval(() => tickRef.current(), 250)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { saveSection<SpeakingState>(mockId, 'speaking', { notes }) }, [mockId, notes])

  useEffect(() => {
    if (!failure || finishing) return
    onFail(failure.kind === 'mic' ? t('mockExam.micDenied') : failure.message ?? t('speak.realtimeError'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [failure])

  const { stage } = view
  const cardShown = stage === 'card' || stage === 'prep' || stage === 'begin' || stage === 'talk'
  const mode: OrbMode = finishing || !connected ? 'think' : view.busy ? 'speak' : view.speaking ? 'rec' : 'idle'
  const caption = finishing ? t('speak.finishing')
    : !connected ? t('speak.connecting')
    : stage === 'prep' ? t('mockExam.prepHint')
    : view.busy ? t('speak.orbSpeaking')
    : view.speaking ? t('speak.youSpeak')
    : stage === 'talk' ? t('mockExam.talkHint') : t('speak.goAhead')

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: 'var(--bg)', color: 'var(--text)' }}>
      <audio ref={audioRef} autoPlay hidden />
      <div style={{ flexShrink: 0, background: 'var(--exam-bar)', color: '#fff', padding: '8px 16px', minHeight: 48, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <strong style={{ fontSize: 13.5 }}>Speaking · {t('mockExam.part')} {partOf(stage)}</strong>
        {stage === 'prep' && <ExamClock seconds={view.left} warnAt={15} label={t('mockExam.prep')} />}
        {stage === 'talk' && <ExamClock seconds={view.left} warnAt={15} label={t('mockExam.talk')} />}
      </div>

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: isMobile || !cardShown ? 'column' : 'row', alignItems: 'center', justifyContent: isMobile && cardShown ? 'flex-start' : 'center', gap: isMobile ? 20 : 56, padding: isMobile ? '20px 16px 28px' : '32px 48px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
          <ExaminerOrb mode={mode} size={cardShown ? (isMobile ? 88 : 160) : isMobile ? 168 : 212} live={connected && !finishing} local={localAnalyserRef} remote={remoteAnalyserRef} />
          <p role="status" style={{ margin: 0, fontSize: 15, fontWeight: 500, color: 'var(--text-2)', textAlign: 'center' }}>{caption}</p>
        </div>

        {cardShown && (
          <div style={{ width: '100%', maxWidth: 520, display: 'grid', gap: 14 }}>
            <section aria-label={t('mockExam.taskCard')} style={{ background: 'var(--bg-elev)', border: '1px solid var(--border-strong)', borderRadius: 12, padding: isMobile ? 18 : 24, fontSize: 16, lineHeight: 1.55 }}>
              <p style={{ margin: '0 0 12px', fontWeight: 700, fontSize: 17 }}>{card.topic}</p>
              <p style={{ margin: '0 0 6px' }}>You should say:</p>
              <ul style={{ margin: '0 0 10px', paddingLeft: 22, listStyle: 'disc' }}>{card.points.map(p => <li key={p}>{p}</li>)}</ul>
              <p style={{ margin: 0 }}>and explain {card.explain}.</p>
            </section>
            <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 600, color: 'var(--text-2)' }}>
              {t('mockExam.notes')}
              <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={isMobile ? 4 : 6} spellCheck={false} placeholder={t('mockExam.notesPlaceholder')}
                style={{ width: '100%', resize: 'vertical', padding: 12, borderRadius: 10, border: '1px solid var(--border-strong)', background: 'var(--bg-elev)', color: 'var(--text)', fontSize: 16, lineHeight: 1.5, fontFamily: 'var(--font-sans)' }} />
            </label>
          </div>
        )}
      </div>
    </div>
  )
}
