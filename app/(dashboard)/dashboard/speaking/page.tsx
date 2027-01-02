'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { AiScoreNote } from '@/components/ui/AiScoreNote'
import { useIsMobile } from '@/lib/hooks/useIsMobile'
import type { SpeechSegment } from '@/lib/utils/wavEncode'
import { metricsFromSegments, type FluencyMetrics } from '@/lib/ielts/fluency'
import { SpeakingFocus } from '@/components/speaking/SpeakingFocus'
import { ExaminerOrb, type OrbMode } from '@/components/speaking/ExaminerOrb'
import { useExaminerCall, type ExaminerEvent } from '@/lib/speaking/useExaminerCall'

/* ── Types ─────────────────────────────────────────────────────────────────── */
type Part = 1 | 2 | 3
interface GradeTurn {
  part: Part
  question: string
  answer: string
  duration_ms?: number
  words?: number
  pause_count?: number
  pause_total_ms?: number
  speech_rate_wpm?: number | null
}
interface CriterionResult { band: number; evidence: string }
interface FeedbackResult {
  band_score: number; fluency_score: number; lexical_score: number; grammar_score: number; pronunciation_score: number
  pronunciation_notes: string; pronunciation_from_audio?: boolean
  fluency_metrics?: FluencyMetrics | null
  feedback: { overview: string; strengths: string[]; improvements: string[]; next_band_tip?: string; criteria?: { fluency: CriterionResult; lexical: CriterionResult; grammar: CriterionResult; pronunciation: CriterionResult } }
}
interface CompletePayload { turns: GradeTurn[]; sessionId: string; durationMinutes: number; audioPath?: string; fluencyMetrics?: FluencyMetrics | null }
type Phase = 'ready' | 'live' | 'feedback'

const MicIcon = ({ size = 20, color = 'currentColor' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>
)

/* ── Ready screen ────────────────────────────────────────────────────────── */
function ReadyScreen({ onStart }: { onStart: () => void }) {
  const { t } = useLanguage()
  const isMobile = useIsMobile()
  return (
    <div style={{ flex: 1, background: 'radial-gradient(120% 80% at 50% -10%, var(--accent-soft) 0%, var(--bg) 55%)', color: 'var(--text)', display: 'flex', padding: isMobile ? '24px 18px' : '40px 48px', overflowY: 'auto' }}>
      <div style={{ width: '100%', margin: 'auto', maxWidth: 1040 }}>

        {/* Top row — mic + big start button (spans full width) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 28, justifyContent: isMobile ? 'center' : 'flex-start' }}>
          <div style={{ flexShrink: 0, padding: 18, borderRadius: '50%', background: 'var(--accent-soft)', boxShadow: '0 0 0 1px color-mix(in srgb, var(--accent) 25%, transparent), 0 0 60px -10px color-mix(in srgb, var(--accent) 40%, transparent)', display: 'flex' }}>
            <MicIcon size={38} color="var(--accent)" />
          </div>
          <button onClick={onStart} style={{ display: 'inline-flex', alignItems: 'center', gap: 12, padding: '16px 48px', borderRadius: 'var(--radius-btn)', fontSize: 17, fontWeight: 700, background: 'var(--accent)', color: 'var(--accent-fg)', border: 'none', cursor: 'pointer', boxShadow: '0 12px 36px -10px color-mix(in srgb, var(--accent) 65%, transparent)', whiteSpace: 'nowrap', letterSpacing: '-0.01em' }}>
            <MicIcon size={18} color="var(--accent-fg)" /> {t('speak.start')}
          </button>
        </div>

        {/* Two columns — CSS grid so align-items:stretch works reliably */}
        <div style={isMobile
          ? { display: 'flex', flexDirection: 'column', gap: 28 }
          : { display: 'grid', gridTemplateColumns: '420px 1fr', gap: 44, alignItems: 'stretch' }
        }>
          {/* Left */}
          <div style={{ textAlign: isMobile ? 'center' : 'left' }}>
            <h1 style={{ fontSize: isMobile ? 25 : 30, fontWeight: 700, letterSpacing: '-0.03em', margin: '0 0 12px', color: 'var(--text)' }}>{t('speak.readyTitle')}</h1>
            <p style={{ fontSize: 15, color: 'var(--text-2)', lineHeight: 1.65, margin: '0 0 22px' }}>
              {t('speak.readyDesc')}
            </p>
            <div style={{ display: 'grid', gap: 8, textAlign: 'left' }}>
              {[t('speak.b1'), t('speak.b2'), t('speak.b3'), t('speak.b4')].map((s, i) => (
                <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '11px 15px', background: 'var(--bg-elev)', borderRadius: 12, border: '1px solid var(--border)' }}>
                  <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L20 7"/></svg>
                  <span style={{ fontSize: 14, color: 'var(--text)' }}>{s}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right — flex column so card stretches to grid cell height */}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <SpeakingFocus fullHeight />
          </div>
        </div>

      </div>
    </div>
  )
}

/* ── Feedback screen ─────────────────────────────────────────────────────── */
const CRIT_META = [
  { key: 'fluency' as const, label: 'speak.critFluency' },
  { key: 'lexical' as const, label: 'speak.critLexical' },
  { key: 'grammar' as const, label: 'speak.critGrammar' },
  { key: 'pronunciation' as const, label: 'speak.critPron' },
]
function BandRing({ band }: { band: number }) {
  const { t } = useLanguage()
  const r = 58, c = 2 * Math.PI * r
  const off = c * (1 - Math.max(0, Math.min(9, band)) / 9)
  return (
    <div style={{ position: 'relative', width: 148, height: 148, flexShrink: 0 }}>
      <svg width={148} height={148} viewBox="0 0 148 148">
        <circle cx={74} cy={74} r={r} fill="none" stroke="var(--border)" strokeWidth={9} />
        <circle cx={74} cy={74} r={r} fill="none" stroke="var(--accent)" strokeWidth={9} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={off} transform="rotate(-90 74 74)" style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.2,.7,.2,1)' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontFamily: 'var(--font-display)', fontStyle: 'normal', fontSize: 52, lineHeight: 1, color: 'var(--accent)', fontWeight: 500 }}>{band.toFixed(1)}</div>
        <div style={{ fontSize: 10, letterSpacing: '0.12em', color: 'var(--text-3)', marginTop: 2 }}>{t('speak.band')}</div>
      </div>
    </div>
  )
}
function FeedbackScreen({ result, onBack }: { result: FeedbackResult; onBack: () => void }) {
  const { t } = useLanguage()
  const isMobile = useIsMobile()
  const scoreFor = { fluency: result.fluency_score, lexical: result.lexical_score, grammar: result.grammar_score, pronunciation: result.pronunciation_score }
  const fb = result.feedback
  return (
    <div style={{ padding: isMobile ? '20px 16px 72px' : '28px 32px 80px', maxWidth: 860, margin: '0 auto' }}>
      <button onClick={onBack} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, color: 'var(--text-2)', background: 'none', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 12px', cursor: 'pointer', marginBottom: 22 }}>
        <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M11 19l-7-7 7-7"/></svg>
        {t('speak.back')}
      </button>
      <h1 style={{ fontSize: isMobile ? 26 : 32, letterSpacing: '-0.025em', margin: '0 0 4px', fontWeight: 700, color: 'var(--text)' }}>{t('speak.result')}</h1>
      <p style={{ color: 'var(--text-2)', margin: '0 0 24px', fontSize: 15 }}>{t('speak.resultSub')}</p>
      <div className="card" style={{ padding: isMobile ? 18 : 28, display: isMobile ? 'flex' : 'grid', flexDirection: 'column', gridTemplateColumns: '148px 1fr', gap: isMobile ? 20 : 36, alignItems: isMobile ? 'stretch' : 'center', marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'center' }}><BandRing band={result.band_score} /></div>
        <div style={{ display: 'grid', gap: 16 }}>
          {CRIT_META.map(({ key, label }) => {
            const v = scoreFor[key]
            const evidence = fb.criteria?.[key]?.evidence
            return (
              <div key={key}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{t(label)}</span>
                  <span style={{ fontSize: 13, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--accent)' }}>{v.toFixed(1)}</span>
                </div>
                <div style={{ height: 6, background: 'var(--bg-soft)', borderRadius: 999, overflow: 'hidden' }}>
                  <div style={{ width: `${(v / 9) * 100}%`, height: '100%', background: 'var(--accent)', borderRadius: 999, transition: 'width .8s cubic-bezier(.2,.7,.2,1)' }}/>
                </div>
                {evidence && <p style={{ fontSize: 12, color: 'var(--text-3)', margin: '6px 0 0', lineHeight: 1.5 }}>{evidence}</p>}
                {key === 'fluency' && result.fluency_metrics && (result.fluency_metrics.speech_rate_wpm != null || result.fluency_metrics.words > 0) && (
                  <p style={{ fontSize: 11, color: 'var(--accent)', margin: '5px 0 0', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                    {t('speak.fcMetrics', {
                      wpm: result.fluency_metrics.speech_rate_wpm != null ? String(Math.round(result.fluency_metrics.speech_rate_wpm)) : '—',
                      pauses: String(result.fluency_metrics.pause_count),
                      secs: (result.fluency_metrics.pause_total_ms / 1000).toFixed(0),
                    })}
                  </p>
                )}
                {key === 'pronunciation' && (
                  <>
                    <p style={{ fontSize: 11, color: result.pronunciation_from_audio ? 'var(--accent)' : 'var(--text-3)', margin: '5px 0 0', fontWeight: 600 }}>
                      {result.pronunciation_from_audio ? t('speak.pronFromAudio') : t('speak.pronFromText')}
                    </p>
                    {result.pronunciation_notes && (
                      <p style={{ fontSize: 12, color: 'var(--text-3)', margin: '4px 0 0', lineHeight: 1.5, fontStyle: 'normal' }}>{result.pronunciation_notes}</p>
                    )}
                  </>
                )}
              </div>
            )
          })}
        </div>
      </div>
      <AiScoreNote style={{ margin: '0 0 16px', maxWidth: 'none', textAlign: 'left' }} />
      {fb.overview && <div className="card" style={{ padding: 22, marginBottom: 16 }}><p style={{ fontSize: 14.5, lineHeight: 1.65, margin: 0, color: 'var(--text)' }}>{fb.overview}</p></div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: 16, marginBottom: 16 }}>
        {fb.strengths?.length > 0 && (
          <div className="card" style={{ padding: 22 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--accent)', marginBottom: 12 }}>{t('speak.strengths')}</div>
            {fb.strengths.map((s, i) => <div key={i} style={{ display: 'flex', gap: 9, fontSize: 13.5, lineHeight: 1.55, color: 'var(--text)', marginBottom: 9 }}><span style={{ color: 'var(--accent)', flexShrink: 0 }}>✓</span><span>{s}</span></div>)}
          </div>
        )}
        {fb.improvements?.length > 0 && (
          <div className="card" style={{ padding: 22 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--warn)', marginBottom: 12 }}>{t('speak.improve')}</div>
            {fb.improvements.map((s, i) => <div key={i} style={{ display: 'flex', gap: 9, fontSize: 13.5, lineHeight: 1.55, color: 'var(--text)', marginBottom: 9 }}><span style={{ color: 'var(--warn)', flexShrink: 0 }}>→</span><span>{s}</span></div>)}
          </div>
        )}
      </div>
      {fb.next_band_tip && (
        <div className="card" style={{ padding: 22, background: 'var(--accent-soft)', borderColor: 'transparent', display: 'flex', gap: 14, alignItems: 'flex-start' }}>
          <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: 2 }}><path d="M12 3l1.7 4.8L18 9.5l-4.3 1.7L12 16l-1.7-4.8L6 9.5l4.3-1.7z"/></svg>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--accent)', marginBottom: 5 }}>{t('speak.nextBand')}</div>
            <p style={{ fontSize: 14, lineHeight: 1.6, margin: 0, color: 'var(--text)' }}>{fb.next_band_tip}</p>
          </div>
        </div>
      )}
    </div>
  )
}

/* ── Build grade turns from the running realtime transcript ─────────────────── */
interface TranscriptItem { role: 'examiner' | 'candidate'; text: string }
function buildTurns(items: TranscriptItem[], turnSegments: SpeechSegment[][] = []): GradeTurn[] {
  const out: GradeTurn[] = []
  let pendingQ = ''
  let answerIdx = 0
  for (const it of items) {
    if (it.role === 'examiner') pendingQ = it.text
    else if (it.text.trim()) {
      const answer = it.text.trim()
      // Per-turn fluency from this answer's VAD speech segments (client half of
      // the hybrid). `metricsFromSegments` returns word-count-only metrics when
      // no segments were captured for the turn.
      const words = answer.split(/\s+/).filter(Boolean).length
      const m = metricsFromSegments(turnSegments[answerIdx] ?? [], words)
      out.push({
        part: 1, question: pendingQ, answer,
        duration_ms: m.duration_ms || undefined,
        words: m.words || undefined,
        pause_count: m.pause_count,
        pause_total_ms: m.pause_total_ms,
        speech_rate_wpm: m.speech_rate_wpm,
      })
      pendingQ = ''
      answerIdx++
    }
  }
  // Spread parts across the conversation so stored turns aren't all "Part 1".
  const n = out.length
  out.forEach((tn, i) => { tn.part = i < n * 0.45 ? 1 : i < n * 0.65 ? 2 : 3 })
  return out
}

/* ── Live realtime exam (speech-to-speech, fully hands-free) ─────────────────── */
function RealtimeExam({ sessionId, grading, error, onComplete, onExit }: {
  sessionId: string; grading: boolean; error: string
  onComplete: (p: CompletePayload) => void
  onExit: () => void
}) {
  const { t } = useLanguage()
  const isMobile = useIsMobile()

  const [ending, setEnding] = useState(false)
  const [assistantSpeaking, setAssistantSpeaking] = useState(false)
  const [userSpeaking, setUserSpeaking] = useState(false)
  const [lastExaminer, setLastExaminer] = useState('')
  const [lastUser, setLastUser] = useState('')
  const [answered, setAnswered] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [part, setPart] = useState<Part>(1)
  const [partBanner, setPartBanner] = useState<Part | null>(null)

  const transcriptRef = useRef<TranscriptItem[]>([])
  // Speech segments of each answer, in the order of the answers in buildTurns,
  // so per-turn fluency lines up.
  const turnSegmentsRef = useRef<SpeechSegment[][]>([])
  // Heuristic part tracking (the realtime model isn't asked to announce parts).
  const partRef = useRef<Part>(1)
  const answeredRef = useRef(0)
  const p2AnswersRef = useRef(0)

  const claimRef = useRef<() => SpeechSegment[]>(() => [])

  const handleEvent = useCallback((msg: ExaminerEvent) => {
    switch (msg.type) {
      case 'input_audio_buffer.speech_started': setUserSpeaking(true); break
      case 'input_audio_buffer.speech_stopped': setUserSpeaking(false); break
      case 'response.created':
      case 'response.output_audio.delta':
      case 'response.audio.delta':
        setAssistantSpeaking(true); break
      case 'response.output_audio.done':
      case 'response.audio.done':
      case 'response.done':
        setAssistantSpeaking(false); break
      case 'conversation.item.input_audio_transcription.completed':
        if (msg.transcript?.trim()) {
          transcriptRef.current.push({ role: 'candidate', text: msg.transcript.trim() })
          setLastUser(msg.transcript.trim())
          turnSegmentsRef.current.push(claimRef.current())
          answeredRef.current += 1
          setAnswered(answeredRef.current)
          // Part progression: long turn done -> discussion; safety bump if the
          // Part 2 cue was never detected.
          let np = partRef.current
          if (np === 2) { p2AnswersRef.current += 1; if (p2AnswersRef.current >= 2) np = 3 }
          if (np === 1 && answeredRef.current >= 6) np = 2
          if (np !== partRef.current) { partRef.current = np; setPart(np) }
        }
        break
      case 'response.output_audio_transcript.done':
      case 'response.audio_transcript.done':
        if (msg.transcript?.trim()) {
          const text = msg.transcript.trim()
          transcriptRef.current.push({ role: 'examiner', text })
          setLastExaminer(text)
          // The long-turn cue marks the start of Part 2.
          if (partRef.current === 1 && /i'?d like you to (talk|speak) about|talk about .{0,40}\bfor (a|one|two|1|2)\b|for (one|two|1|2)\s*(to\s*(one|two|1|2)\s*)?minutes?|a minute or two/i.test(text)) {
            partRef.current = 2; p2AnswersRef.current = 0; setPart(2)
          }
        }
        break
    }
  }, [])

  const { connected, failure, audioRef, localAnalyserRef, remoteAnalyserRef, claimSegments, finish } = useExaminerCall({
    url: '/api/ai/realtime/connect',
    onEvent: handleEvent,
    onOpen: send => send({ type: 'response.create' }), // examiner greets first
  })
  useEffect(() => { claimRef.current = claimSegments }, [claimSegments])
  const status = ending ? 'ending' : connected ? 'live' : 'connecting'
  const connError = !failure ? '' : failure.kind === 'mic' ? t('speak.errDenied') : failure.message ?? t('speak.realtimeError')

  // session timer
  useEffect(() => { const id = setInterval(() => setElapsed(s => s + 1), 1000); return () => clearInterval(id) }, [])

  // Flash a transition banner when we move into Part 2 / Part 3.
  useEffect(() => {
    if (part === 1) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPartBanner(part)
    const id = setTimeout(() => setPartBanner(null), 2600)
    return () => clearTimeout(id)
  }, [part])

  async function endTest() {
    if (ending) return
    setEnding(true)
    const { audioPath, fluencyMetrics } = await finish(sessionId)
    onComplete({ turns: buildTurns(transcriptRef.current, turnSegmentsRef.current), sessionId, durationMinutes: Math.max(1, Math.round(elapsed / 60)), audioPath, fluencyMetrics })
  }

  // The server hangs up at 30 minutes (lib/openai/liveCalls.server.ts): finish before that, with a score.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- once, when the time is over
    if (elapsed === 28 * 60 && connected) endTest()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsed])

  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0')
  const ss = String(elapsed % 60).padStart(2, '0')
  const orbSize = isMobile ? 168 : 212

  const orbMode: OrbMode =
    grading || status === 'connecting' || status === 'ending' ? 'think'
    : assistantSpeaking ? 'speak'
    : userSpeaking ? 'rec'
    : 'idle'

  const caption =
    grading ? t('speak.scoring')
    : status === 'connecting' ? t('speak.connecting')
    : status === 'ending' ? t('speak.finishing')
    : assistantSpeaking ? t('speak.orbSpeaking')
    : userSpeaking ? t('speak.youSpeak')
    : t('speak.goAhead')

  const partLabel = (p: Part) => t(p === 1 ? 'speak.partIntro' : p === 2 ? 'speak.partLong' : 'speak.partDisc')
  const partPct = part === 1 ? 33 : part === 2 ? 66 : 100

  return (
    <div style={{ position: 'relative', flex: 1, background: 'radial-gradient(120% 70% at 50% -5%, var(--accent-soft) 0%, var(--bg) 55%)', color: 'var(--text)', display: 'flex', flexDirection: 'column' }}>
      {/* Part transition banner */}
      {partBanner && (
        <div key={partBanner} className="animate-fade-up" style={{ position: 'absolute', top: isMobile ? 60 : 70, left: '50%', transform: 'translateX(-50%)', zIndex: 10, display: 'inline-flex', alignItems: 'center', gap: 10, padding: '10px 18px', borderRadius: 999, background: 'var(--accent)', color: 'var(--accent-fg)', boxShadow: '0 14px 40px -10px color-mix(in srgb, var(--accent) 60%, transparent)', whiteSpace: 'nowrap' }}>
          <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.02em' }}>{t('speak.part')} {partBanner}</span>
          <span style={{ width: 4, height: 4, borderRadius: '50%', background: 'currentColor', opacity: 0.6 }}/>
          <span style={{ fontSize: 13, fontWeight: 600 }}>{partLabel(partBanner)}</span>
        </div>
      )}

      <audio ref={audioRef} autoPlay hidden />

      {/* Header */}
      <header style={{ padding: isMobile ? '12px 16px' : '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: status === 'live' ? 'var(--accent)' : 'var(--text-3)', boxShadow: status === 'live' ? '0 0 0 4px color-mix(in srgb, var(--accent) 20%, transparent)' : 'none' }}/>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent)' }}>{t('speak.examiner')}</span>
          <span style={{ fontSize: 13, color: 'var(--text-3)' }}>· Sarah</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 13.5, color: 'var(--text-2)', fontFamily: 'var(--font-mono)' }}>{mm}:{ss}</span>
          <button onClick={onExit} style={{ padding: '6px 14px', background: 'transparent', border: '1px solid var(--border-strong)', borderRadius: 8, fontSize: 12, color: 'var(--text-2)', cursor: 'pointer' }}>{t('speak.endTest')}</button>
        </div>
      </header>

      {/* Part indicator */}
      <div style={{ padding: isMobile ? '12px 16px 0' : '14px 24px 0', flexShrink: 0 }}>
        <div style={{ maxWidth: 560, margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontSize: 12.5, fontWeight: 600, color: 'var(--accent)' }}>
            <span style={{ padding: '2px 9px', borderRadius: 999, background: 'var(--accent-soft)', border: '1px solid color-mix(in srgb, var(--accent) 35%, transparent)' }}>{t('speak.part')} {part}</span>
            <span style={{ transition: 'opacity .3s' }}>{partLabel(part)}</span>
          </div>
          <div style={{ height: 3, background: 'var(--bg-soft)', borderRadius: 999, overflow: 'hidden' }}>
            <div style={{ width: `${partPct}%`, height: '100%', background: 'var(--accent)', borderRadius: 999, transition: 'width .6s cubic-bezier(.2,.7,.2,1)' }}/>
          </div>
        </div>
      </div>

      {/* Body — the orb */}
      <div style={{ flex: 1, overflow: 'auto', padding: isMobile ? '20px 16px 24px' : '28px 24px 32px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ maxWidth: 560, margin: '0 auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
          <ExaminerOrb mode={orbMode} size={orbSize} live={status === 'live'} local={localAnalyserRef} remote={remoteAnalyserRef} />

          <div style={{ textAlign: 'center', minHeight: 22 }}>
            <span style={{ fontSize: 15, fontWeight: 500, color: orbMode === 'speak' ? 'var(--accent)' : 'var(--text-2)' }}>{caption}</span>
          </div>

          {/* Live transcript peek */}
          {(lastExaminer || lastUser) && status === 'live' && (
            <div style={{ width: '100%', maxWidth: 520, display: 'grid', gap: 10, marginTop: 4 }}>
              {lastExaminer && (
                <div style={{ background: 'var(--bg-elev)', border: '1px solid var(--border)', borderRadius: 14, padding: '12px 16px' }}>
                  <div style={{ fontSize: 10, letterSpacing: '0.08em', color: 'var(--text-3)', fontWeight: 600, marginBottom: 4 }}>{t('speak.examinerLabel')}</div>
                  <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.5, color: 'var(--text)' }}>{lastExaminer}</p>
                </div>
              )}
              {lastUser && (
                <div style={{ background: 'transparent', border: '1px solid var(--border)', borderRadius: 14, padding: '12px 16px' }}>
                  <div style={{ fontSize: 10, letterSpacing: '0.08em', color: 'var(--text-3)', fontWeight: 600, marginBottom: 4 }}>{t('speak.yourAnswer')}</div>
                  <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: 'var(--text-2)' }}>{lastUser}</p>
                </div>
              )}
            </div>
          )}

          {(connError || error) && <div role="alert" style={{ fontSize: 13, color: 'var(--danger)', textAlign: 'center' }}>{connError || error}</div>}
        </div>
      </div>

      {/* Dock — finish & score */}
      <div style={{ padding: isMobile ? '12px 16px 18px' : '14px 24px 18px', paddingBottom: isMobile ? 'calc(14px + env(safe-area-inset-bottom))' : 18, borderTop: '1px solid var(--border)', background: 'color-mix(in srgb, var(--bg-soft) 70%, transparent)', backdropFilter: 'blur(8px)', flexShrink: 0 }}>
        <div style={{ maxWidth: 560, margin: '0 auto' }}>
          <button
            onClick={endTest}
            disabled={status !== 'live' || grading || answered === 0}
            style={{ width: '100%', padding: '14px', borderRadius: 'var(--radius-btn)', fontSize: 14.5, fontWeight: 700, background: status !== 'live' || grading || answered === 0 ? 'var(--bg-soft)' : 'var(--accent)', color: status !== 'live' || grading || answered === 0 ? 'var(--text-3)' : 'var(--accent-fg)', border: status !== 'live' || grading || answered === 0 ? '1px solid var(--border)' : 'none', cursor: status !== 'live' || grading || answered === 0 ? 'not-allowed' : 'pointer' }}>
            {grading ? t('speak.scoring') : status === 'ending' ? t('speak.finishing') : t('speak.endScore')}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ── Main page ───────────────────────────────────────────────────────────── */
function newSessionId(): string {
  try { return crypto.randomUUID() } catch { return `${Date.now()}-${Math.random().toString(36).slice(2)}` }
}

// Speaking practice. The mock has its own, stricter screen
// (components/mock/MockSpeaking.tsx).
function SpeakingExam() {
  const { t } = useLanguage()
  const [phase, setPhase] = useState<Phase>('ready')
  const [sessionId, setSessionId] = useState('')
  const [grading, setGrading] = useState(false)
  const [result, setResult] = useState<FeedbackResult | null>(null)
  const [error, setError] = useState('')

  async function handleComplete({ turns, sessionId: sid, durationMinutes, audioPath, fluencyMetrics }: CompletePayload) {
    if (turns.length === 0) { setError(''); setPhase('ready'); return }
    setError(''); setResult(null); setGrading(true)
    try {
      const res = await fetch('/api/ai/speaking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ turns, sessionId: sid, durationMinutes, audioPath, fluencyMetrics, topic: 'Live speaking test' }),
      })
      const data = await res.json()
      if (!res.ok) setError(res.status === 503 ? t('common.unavailable') : res.status >= 500 ? t('speak.scoreFailed') : data.error ?? t('speak.scoreFailed'))
      else { setResult(data); setPhase('feedback') }
    } catch { setError(t('common.networkError')) }
    finally { setGrading(false) }
  }

  if (phase === 'ready') {
    return <ReadyScreen onStart={() => { setSessionId(newSessionId()); setError(''); setResult(null); setPhase('live') }} />
  }
  if (phase === 'feedback' && result) {
    return <FeedbackScreen result={result} onBack={() => { setResult(null); setPhase('ready') }} />
  }
  return (
    <RealtimeExam
      key={sessionId}
      sessionId={sessionId}
      grading={grading}
      error={error}
      onComplete={handleComplete}
      onExit={() => { setError(''); setPhase('ready') }}
    />
  )
}

// Standalone /dashboard/speaking route.
export default function SpeakingPage() {
  return <SpeakingExam />
}
