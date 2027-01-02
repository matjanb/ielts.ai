'use client'

import { Compass, Skull, Target, type LucideIcon } from 'lucide-react'
import { useState, useRef, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { useIsMobile } from '@/lib/hooks/useIsMobile'
import type { RoastMode } from '@/lib/ai/roastMode'
import { createClient } from '@/lib/supabase/client'
import { getUser } from '@/lib/services/auth'
import { getDashboardData } from '@/lib/services/progress'
import { getStreakInfo } from '@/lib/services/streak'
import { currentBands, type BandRow } from '@/lib/utils/currentBands'
import { redirectToPaywallOn403 } from '@/lib/paywall'
import { daysUntil } from '@/lib/dailyPlan'
import { LoadError } from '@/components/ui/LoadError'

// All-skill snapshot the strategist reasons over (sent to the realtime route).
type StrategyContext = {
  name: string | null
  targetBand: number | null
  overall: number | null
  perSkill: Partial<Record<'listening' | 'reading' | 'writing' | 'speaking', number>>
  weakestSkill: string | null
  trend: 'up' | 'flat' | 'down' | null
  streakDays: number | null
  dailyMinutes: number | null
  timeline: string | null
  themes: string[]
  hasData: boolean
}

/** Null when signed out. Throws when anything cannot be read: the coach must not tell a student with results that there are none. */
async function fetchStrategyContext(): Promise<StrategyContext | null> {
  const { user } = await getUser()
  if (!user) return null
  const supabase = createClient()
  const [dash, streak, onb, fb] = await Promise.all([
    getDashboardData(user.id),
    getStreakInfo().catch(() => null),
    supabase.from('onboarding_data').select('timeline').eq('user_id', user.id).maybeSingle(),
    supabase.from('speaking_submissions').select('ai_feedback').eq('user_id', user.id).order('created_at', { ascending: false }).limit(5),
  ])

  if (onb.error || fb.error) throw onb.error ?? fb.error

  const profile = dash.profile as { full_name?: string | null; target_band_score?: number | null; exam_date?: string | null } | null
  const daysToExam = daysUntil(profile?.exam_date)
  const history = (dash.bandHistory ?? []) as BandRow[]

  // History is newest-first → first occurrence per skill is the latest band.
  const perSkill: StrategyContext['perSkill'] = {}
  const overall = currentBands(history).overall || null
  const overallSeq: number[] = []
  for (const row of history) {
    if (row.skill === 'overall') { overallSeq.push(row.score); continue }
    if (['listening', 'reading', 'writing', 'speaking'].includes(row.skill)) {
      const s = row.skill as keyof StrategyContext['perSkill']
      if (perSkill[s] == null) perSkill[s] = row.score
    }
  }

  const skillEntries = Object.entries(perSkill) as [string, number][]
  const weakest = [...skillEntries].sort((a, b) => a[1] - b[1])[0]
  const trend: StrategyContext['trend'] = overallSeq.length >= 2
    ? (overallSeq[0] > overallSeq[1] ? 'up' : overallSeq[0] < overallSeq[1] ? 'down' : 'flat')
    : null

  const themes: string[] = []
  for (const row of (fb.data ?? []) as { ai_feedback: string | null }[]) {
    if (!row.ai_feedback) continue
    try {
      const parsed = JSON.parse(row.ai_feedback) as { improvements?: string[] }
      if (Array.isArray(parsed.improvements)) themes.push(...parsed.improvements.slice(0, 2))
    } catch { /* skip */ }
  }

  return {
    name: profile?.full_name ?? null,
    targetBand: profile?.target_band_score ?? null,
    overall,
    perSkill,
    weakestSkill: weakest?.[0] ?? null,
    trend,
    streakDays: streak?.current ?? null,
    dailyMinutes: streak?.dailyMinutes ?? null,
    timeline: daysToExam !== undefined ? `in ${daysToExam} days` : (onb.data as { timeline?: string | null } | null)?.timeline ?? null,
    themes: [...new Set(themes)].slice(0, 4),
    hasData: overall != null || skillEntries.length > 0,
  }
}

type Lang = 'en' | 'ru' | 'kz' | 'ky' | 'uz'
type Status = 'connecting' | 'live' | 'ending'

/* ── Particle sphere ──────────────────────────────────────── */
type Particle = { x: number; y: number; z: number; baseSize: number }

function genParticles(count: number): Particle[] {
  const pts: Particle[] = []
  const phi = Math.PI * (Math.sqrt(5) - 1)
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2
    const r = Math.sqrt(Math.max(0, 1 - y * y))
    const theta = phi * i
    pts.push({ x: Math.cos(theta) * r, y, z: Math.sin(theta) * r, baseSize: 0.8 + Math.random() * 2.4 })
  }
  return pts
}

function lerpColor(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const r = Math.round(((pa >> 16) & 0xff) * (1 - t) + ((pb >> 16) & 0xff) * t)
  const g = Math.round(((pa >> 8) & 0xff) * (1 - t) + ((pb >> 8) & 0xff) * t)
  const bv = Math.round((pa & 0xff) * (1 - t) + (pb & 0xff) * t)
  return `rgb(${r},${g},${bv})`
}

// Colors per mode: [top, mid, bottom]
const SPHERE_COLORS: Record<RoastMode, [string, string, string]> = {
  polite: ['#818cf8', '#c084fc', '#a78bfa'],   // indigo → violet
  roast:  ['#38bdf8', '#fb923c', '#f97316'],   // blue → orange (like reference)
  savage: ['#f87171', '#fb923c', '#b91c1c'],   // red → orange-red
}

function drawSphere(
  ctx: CanvasRenderingContext2D, S: number,
  particles: Particle[], rotY: number, audioLevel: number, pulse: number, mode: RoastMode,
) {
  ctx.clearRect(0, 0, S, S)
  const cx = S / 2, cy = S / 2
  // S is the buffer size (1.5× the display), so sphere comfortably fits within
  const R = S * 0.32 * (1 + audioLevel * 0.18 + pulse * 0.08)
  const cols = SPHERE_COLORS[mode]
  const cosR = Math.cos(rotY), sinR = Math.sin(rotY)

  const proj = particles.map(p => {
    const rx = p.x * cosR + p.z * sinR
    const rz = -p.x * sinR + p.z * cosR
    const ry = p.y
    const s = 3.5 / (3.5 + rz * 0.5)
    return {
      sx: cx + rx * R * s,
      sy: cy - ry * R * s,
      z: rz,
      size: p.baseSize * s * (1 + audioLevel * 0.9 + pulse * 0.3),
      opacity: Math.min(1, (0.25 + 0.75 * ((rz + 1) / 2)) * (0.65 + audioLevel * 0.6 + pulse * 0.3)),
      t: (ry + 1) / 2,
    }
  }).sort((a, b) => a.z - b.z)

  // No per-particle shadowBlur (very expensive) — overall glow comes from CSS drop-shadow
  for (const p of proj) {
    if (p.size < 0.3 || p.opacity < 0.03) continue
    const col = p.t < 0.5
      ? lerpColor(cols[0], cols[1], p.t * 2)
      : lerpColor(cols[1], cols[2], (p.t - 0.5) * 2)
    ctx.globalAlpha = p.opacity
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.arc(p.sx, p.sy, Math.max(0.4, p.size), 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}
/* ──────────────────────────────────────────────────────────── */

// All three are STRATEGISTS — only the tone differs.
const MODES: { id: RoastMode; Icon: LucideIcon; label: Record<Lang, string>; desc: Record<Lang, string> }[] = [
  {
    id: 'polite', Icon: Compass,
    label: { en: 'Supportive', ru: 'Поддержка',  kz: 'Қолдау',     ky: 'Колдоо',     uz: 'Qoʻllab' },
    desc:  { en: 'Warm, motivating mentor', ru: 'Тёплый, мотивирующий ментор', kz: 'Жылы, ынталандырушы ментор', ky: 'Жылуу, шыктандыруучу ментор', uz: 'Iliq, ilhomlantiruvchi murabbiy' },
  },
  {
    id: 'roast', Icon: Target,
    label: { en: 'Tough love', ru: 'Жёстко',      kz: 'Қатал',      ky: 'Катуу',      uz: 'Qattiq' },
    desc:  { en: 'Blunt & direct, still a plan', ru: 'Прямо и без воды, но всегда план', kz: 'Тура әрі ашық, бірақ әрқашан жоспар', ky: 'Түз жана ачык, бирок ар дайым план', uz: 'Toʻgʻridan-toʻgʻri, lekin doim reja' },
  },
  {
    id: 'savage', Icon: Skull,
    label: { en: 'No filter', ru: 'Без цензуры', kz: 'Цензурасыз', ky: 'Цензурасыз', uz: 'Sensorsiz' },
    desc:  { en: '18+ brutal — real plan under the swearing', ru: '18+ жёстко — но под матом реальный план', kz: '18+ қатал — боқтықтың астында нақты жоспар', ky: '18+ катуу — сөгүнүүнүн астында чыныгы план', uz: '18+ shafqatsiz — soʻkinish ostida real reja' },
  },
]

const MicIcon = ({ size = 24, color = 'currentColor' }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/>
  </svg>
)

/* ── Ready screen ── */
function ReadyScreen({ mode, onModeChange, onStart, lang }: {
  mode: RoastMode; onModeChange: (m: RoastMode) => void; onStart: () => void; lang: Lang
}) {
  const isMobile = useIsMobile()
  const current = MODES.find(m => m.id === mode)!

  const TITLE: Record<Lang, string> = { en: 'Strategy', ru: 'Стратегия', kz: 'Стратегия', ky: 'Стратегия', uz: 'Strategiya' }
  const DESC: Record<Lang, string> = {
    en: 'Your personal IELTS strategist. It reads your real scores, finds your weak spots, and builds your study plan — live, by voice.',
    ru: 'Ваш личный IELTS-стратег. Смотрит ваши реальные баллы, находит слабые места и строит план обучения — вживую, голосом.',
    kz: 'Сіздің жеке IELTS-стратегіңіз. Нақты балл нәтижелеріңізді қарап, әлсіз тұстарыңызды тауып, оқу жоспарыңызды құрады — тікелей, дауыспен.',
    ky: 'Сиздин жеке IELTS-стратегиңиз. Чыныгы баллдарыңызды карап, алсыз жактарыңызды таап, окуу планыңызды түзөт — түз эфирде, үн менен.',
    uz: "Shaxsiy IELTS strategingiz. Real ballaringizni koʻrib, zaif tomonlaringizni topadi va oʻquv rejangizni tuzadi — jonli, ovoz orqali.",
  }
  const START: Record<Lang, string> = { en: 'Start session', ru: 'Начать сессию', kz: 'Сессияны бастау', ky: 'Сессияны баштоо', uz: 'Sessiyani boshlash' }
  const PICK: Record<Lang, string> = { en: 'Pick a mode', ru: 'Выберите режим', kz: 'Режим таңдаңыз', ky: 'Режим тандаңыз', uz: 'Rejim tanlang' }

  return (
    <div style={{ flex: 1, background: 'radial-gradient(120% 80% at 50% -10%, var(--accent-soft) 0%, var(--bg) 55%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: isMobile ? 18 : 24 }}>
      <div style={{ maxWidth: 460, width: '100%', textAlign: 'center' }}>
        <div style={{ display: 'inline-grid', placeItems: 'center', width: 88, height: 88, lineHeight: 1, borderRadius: '50%', background: 'var(--accent-soft)', marginBottom: 22, fontSize: 36, boxShadow: '0 0 0 1px color-mix(in srgb, var(--accent) 25%, transparent), 0 0 60px -10px color-mix(in srgb, var(--accent) 40%, transparent)' }}>
          <current.Icon size={34} strokeWidth={1.6} color="var(--accent)" aria-hidden="true" />
        </div>
        <h1 style={{ fontSize: isMobile ? 25 : 30, fontWeight: 700, letterSpacing: '-0.03em', margin: '0 0 10px' }}>{TITLE[lang]}</h1>
        <p style={{ fontSize: 15, color: 'var(--text-2)', lineHeight: 1.6, margin: '0 0 28px' }}>{DESC[lang]}</p>

        <p style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', color: 'var(--text-3)', marginBottom: 10 }}>{PICK[lang]}</p>
        <div style={{ display: 'grid', gap: 8, marginBottom: 28 }}>
          {MODES.map(m => (
            <button key={m.id} onClick={() => onModeChange(m.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px',
                borderRadius: 14, border: `2px solid ${mode === m.id ? 'var(--accent)' : 'var(--border)'}`,
                background: mode === m.id ? 'var(--accent-soft)' : 'var(--bg-elev)',
                cursor: 'pointer', textAlign: 'left', transition: 'all 0.15s',
              }}>
              <m.Icon size={22} strokeWidth={1.8} color="var(--accent)" aria-hidden="true" style={{ flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: mode === m.id ? 'var(--accent)' : 'var(--text)' }}>{m.label[lang]}</div>
                <div style={{ fontSize: 12, color: 'var(--text-3)' }}>{m.desc[lang]}</div>
              </div>
              {mode === m.id && (
                <svg style={{ marginLeft: 'auto', flexShrink: 0 }} width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L20 7"/></svg>
              )}
            </button>
          ))}
        </div>

        <button onClick={onStart}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '14px 32px', borderRadius: 'var(--radius-btn)', fontSize: 15, fontWeight: 700, background: 'var(--accent)', color: 'var(--accent-fg)', border: 'none', cursor: 'pointer', boxShadow: '0 10px 30px -10px color-mix(in srgb, var(--accent) 60%, transparent)' }}>
          <MicIcon size={17} color="var(--accent-fg)" /> {START[lang]}
        </button>
      </div>
    </div>
  )
}

/* ── Live conversation screen ── */
function LiveScreen({ mode, onExit, lang, context }: { mode: RoastMode; onExit: () => void; lang: Lang; context: StrategyContext | null }) {
  const isMobile = useIsMobile()
  const [status, setStatus] = useState<Status>('connecting')
  const [aiSpeaking, setAiSpeaking] = useState(false)
  const [userSpeaking, setUserSpeaking] = useState(false)
  const [lastAi, setLastAi] = useState('')
  const [lastUser, setLastUser] = useState('')
  const { t } = useLanguage()
  const [connError, setConnError] = useState('')
  const [elapsed, setElapsed] = useState(0)

  const pcRef = useRef<RTCPeerConnection | null>(null)
  const dcRef = useRef<RTCDataChannel | null>(null)
  const micStreamRef = useRef<MediaStream | null>(null)
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const localAnalyserRef = useRef<AnalyserNode | null>(null)
  const remoteAnalyserRef = useRef<AnalyserNode | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const particlesRef = useRef<Particle[]>(genParticles(280))
  const rotYRef = useRef(0)
  const rafRef = useRef<number | null>(null)
  const startedRef = useRef(false)

  const currentMode = MODES.find(m => m.id === mode)!
  const glowColor = SPHERE_COLORS[mode][1]

  const END_BTN: Record<Lang, string> = { en: 'End', ru: 'Завершить', kz: 'Аяқтау', ky: 'Аяктоо', uz: 'Tugatish' }
  const CONN: Record<Lang, string> = { en: 'Connecting…', ru: 'Подключение…', kz: 'Қосылуда…', ky: 'Туташтыруу…', uz: 'Ulanmoqda…' }
  const AI_SPEAKING: Record<Lang, string> = { en: 'Speaking…', ru: 'Говорит…', kz: 'Сөйлеп жатыр…', ky: 'Сүйлөп жатат…', uz: 'Gapirmoqda…' }
  const WAITING: Record<Lang, string> = { en: 'Your turn…', ru: 'Ваша очередь…', kz: 'Сіздің кезегіңіз…', ky: 'Сиздин кезегиңиз…', uz: 'Sizning navbatingiz…' }

  const cleanup = useCallback(() => {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null }
    try { dcRef.current?.close() } catch {}
    try { pcRef.current?.getSenders().forEach(s => s.track?.stop()) } catch {}
    try { pcRef.current?.close() } catch {}
    micStreamRef.current?.getTracks().forEach(tr => tr.stop())
    audioCtxRef.current?.close().catch(() => {})
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null
    pcRef.current = null; dcRef.current = null; micStreamRef.current = null
  }, [])

  const ensureCtx = useCallback(() => {
    if (!audioCtxRef.current) {
      const C = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (C) audioCtxRef.current = new C()
    }
    return audioCtxRef.current
  }, [])

  const handleEvent = useCallback((raw: string) => {
    let msg: { type?: string; transcript?: string }
    try { msg = JSON.parse(raw) } catch { return }
    switch (msg.type) {
      case 'input_audio_buffer.speech_started': setUserSpeaking(true); break
      case 'input_audio_buffer.speech_stopped': setUserSpeaking(false); break
      case 'response.created':
      case 'response.output_audio.delta':
      case 'response.audio.delta': setAiSpeaking(true); break
      case 'response.output_audio.done':
      case 'response.audio.done':
      case 'response.done': setAiSpeaking(false); break
      case 'conversation.item.input_audio_transcription.completed':
        if (msg.transcript?.trim()) setLastUser(msg.transcript.trim()); break
      case 'response.output_audio_transcript.done':
      case 'response.audio_transcript.done':
        if (msg.transcript?.trim()) setLastAi(msg.transcript.trim()); break
    }
  }, [])

  // WebRTC connection
  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true
    let cancelled = false

    ;(async () => {
      try {
        const mic = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null)
        if (!mic) { if (!cancelled) setConnError(t('mockExam.micDenied')); return }
        if (cancelled) { mic.getTracks().forEach(tr => tr.stop()); return }
        micStreamRef.current = mic

        const ctx = ensureCtx()
        if (ctx) {
          if (ctx.state === 'suspended') await ctx.resume().catch(() => {})
          const ls = ctx.createMediaStreamSource(mic)
          const la = ctx.createAnalyser(); la.fftSize = 256; la.smoothingTimeConstant = 0.6
          ls.connect(la); localAnalyserRef.current = la
        }

        const pc = new RTCPeerConnection()
        pcRef.current = pc
        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'failed' && !cancelled) { setConnError(t('subscription.errNetwork')); cleanup() }
        }
        pc.ontrack = e => {
          if (remoteAudioRef.current) remoteAudioRef.current.srcObject = e.streams[0]
          const c = ensureCtx()
          if (c) {
            try {
              const rs = c.createMediaStreamSource(e.streams[0])
              const ra = c.createAnalyser(); ra.fftSize = 256; ra.smoothingTimeConstant = 0.6
              rs.connect(ra); remoteAnalyserRef.current = ra
            } catch {}
          }
        }
        pc.addTrack(mic.getTracks()[0], mic)

        const dc = pc.createDataChannel('oai-events')
        dcRef.current = dc
        dc.onmessage = ev => handleEvent(ev.data)
        dc.onopen = () => {
          try {
            // Set temperature per mode — savage needs max chaos (1.2), roast is hot (1.0), polite is measured (0.8)
            const temp = mode === 'savage' ? 1.2 : mode === 'roast' ? 1.0 : 0.8
            dc.send(JSON.stringify({ type: 'session.update', session: { temperature: temp } }))
            dc.send(JSON.stringify({
              type: 'conversation.item.create',
              item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: '[SESSION_START]' }] },
            }))
            dc.send(JSON.stringify({ type: 'response.create' }))
          } catch {}
        }

        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)

        const resp = await fetch(`/api/ai/roast/realtime?mode=${mode}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sdp: offer.sdp ?? '', context, lang }),
        })
        if (redirectToPaywallOn403(resp)) { cleanup(); return }
        if (!resp.ok) {
          if (!cancelled) setConnError(t(resp.status === 429 ? 'common.dailyLimit' : 'subscription.errNetwork'))
          cleanup(); return
        }
        const answer = await resp.text()
        await pc.setRemoteDescription({ type: 'answer', sdp: answer })
        if (!cancelled) setStatus('live')
      } catch { if (!cancelled) { setConnError(t('subscription.errNetwork')); cleanup() } }
    })()

    return () => { cancelled = true; cleanup() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Timer
  useEffect(() => {
    if (connError) return
    const id = setInterval(() => setElapsed(s => s + 1), 1000)
    return () => clearInterval(id)
  }, [connError])

  // Particle sphere animation loop
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = window.devicePixelRatio || 1
    const CSS = isMobile ? 220 : 280
    // Buffer is 1.5× the display size — gives room so sphere never clips into a square
    const BUF = Math.round(CSS * 1.5)
    canvas.width = BUF * dpr
    canvas.height = BUF * dpr
    ctx.scale(dpr, dpr)

    const lbuf = new Uint8Array(256) as Uint8Array<ArrayBuffer>
    const rbuf = new Uint8Array(256) as Uint8Array<ArrayBuffer>
    let smooth = 0
    let pulse = 0
    let alive = true

    const rms = (an: AnalyserNode | null, buf: Uint8Array<ArrayBuffer>) => {
      if (!an) return 0
      an.getByteTimeDomainData(buf)
      let sum = 0
      for (let i = 0; i < buf.length; i++) { const x = (buf[i] - 128) / 128; sum += x * x }
      return Math.sqrt(sum / buf.length) * 4
    }

    const tick = () => {
      if (!alive) return
      const lvl = Math.min(1, Math.max(rms(localAnalyserRef.current, lbuf), rms(remoteAnalyserRef.current, rbuf)))
      // Pulse: spikes when audio suddenly jumps (loud burst)
      const spike = Math.max(0, lvl - smooth)
      smooth += (lvl - smooth) * 0.15
      pulse = Math.max(0, pulse * 0.82 + spike * 3.0)
      // Rotate faster when speaking, extra spin on pulse bursts
      rotYRef.current += 0.005 + smooth * 0.028 + pulse * 0.018
      drawSphere(ctx, BUF, particlesRef.current, rotYRef.current, smooth, pulse, mode)
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)

    return () => { alive = false; if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null } }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, isMobile])

  const handleEnd = () => { setStatus('ending'); cleanup(); onExit() }
  // The server hangs up at 30 minutes (lib/openai/liveCalls.server.ts): leave before that.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- once, when the time is over
    if (elapsed === 28 * 60) handleEnd()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsed])

  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0')
  const ss = String(elapsed % 60).padStart(2, '0')
  const orbSize = isMobile ? 220 : 280

  const caption = connError ? '' : status === 'connecting' ? CONN[lang]
    : status === 'ending' ? '…'
    : aiSpeaking ? AI_SPEAKING[lang]
    : userSpeaking ? (lang === 'ru' ? 'Слушает…' : lang === 'kz' ? 'Тыңдап жатыр…' : lang === 'ky' ? 'Угуп жатат…' : lang === 'uz' ? 'Eshitmoqda…' : 'Listening…')
    : WAITING[lang]

  return (
    <div style={{ position: 'relative', flex: 1, background: '#07080a', display: 'flex', flexDirection: 'column' }}>
      <audio ref={remoteAudioRef} autoPlay hidden />

      {/* Header */}
      <header style={{ padding: isMobile ? '12px 16px' : '14px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.07)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: status === 'live' ? glowColor : '#444', boxShadow: status === 'live' ? `0 0 0 4px color-mix(in srgb, ${glowColor} 25%, transparent)` : 'none', transition: 'all 0.3s' }}/>
          <span style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}><currentMode.Icon size={14} aria-hidden="true" style={{ verticalAlign: '-2px' }} /> {currentMode.label[lang]}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.35)', fontFamily: 'var(--font-mono)' }}>{mm}:{ss}</span>
          <button onClick={handleEnd} style={{ padding: '6px 14px', background: 'transparent', border: '1px solid rgba(255,255,255,0.14)', borderRadius: 8, fontSize: 12, color: 'rgba(255,255,255,0.45)', cursor: 'pointer' }}>
            {END_BTN[lang]}
          </button>
        </div>
      </header>

      {/* Particle sphere */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: isMobile ? '20px 16px 24px' : '28px 24px 32px', gap: 22 }}>
        <canvas
          ref={canvasRef}
          style={{
            width: orbSize, height: orbSize, flexShrink: 0,
            filter: `drop-shadow(0 0 24px color-mix(in srgb, ${glowColor} 70%, transparent)) drop-shadow(0 0 48px color-mix(in srgb, ${glowColor} 35%, transparent))`,
          }}
        />

        <div style={{ textAlign: 'center' }}>
          <span style={{ fontSize: 15, fontWeight: 500, color: aiSpeaking ? glowColor : 'rgba(255,255,255,0.3)' }}>{caption}</span>
        </div>

        {(lastAi || lastUser) && status === 'live' && (
          <div style={{ width: '100%', maxWidth: 520, display: 'grid', gap: 10, marginTop: 4 }}>
            {lastAi && (
              <div style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.09)', borderRadius: 14, padding: '12px 16px' }}>
                <div style={{ fontSize: 10, letterSpacing: '0.08em', color: 'rgba(255,255,255,0.28)', fontWeight: 600, marginBottom: 4 }}>AI</div>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: 'rgba(255,255,255,0.82)' }}>{lastAi}</p>
              </div>
            )}
            {lastUser && (
              <div style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: '12px 16px' }}>
                <div style={{ fontSize: 10, letterSpacing: '0.08em', color: 'rgba(255,255,255,0.22)', fontWeight: 600, marginBottom: 4 }}>
                  {lang === 'ru' ? 'ВЫ' : lang === 'kz' ? 'СІЗ' : lang === 'ky' ? 'СИЗ' : lang === 'uz' ? 'SIZ' : 'YOU'}
                </div>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: 'rgba(255,255,255,0.48)' }}>{lastUser}</p>
              </div>
            )}
          </div>
        )}

        {connError && <div role="alert" style={{ fontSize: 13, color: '#f87171', textAlign: 'center' }}>{connError}</div>}
      </div>
    </div>
  )
}

/* ── Main page ── */
export default function RoastPage() {
  const router = useRouter()
  const { language } = useLanguage()
  // App uses 'kg' for Kyrgyz; this page/route key it as 'ky'.
  const lang = (language === 'kg' ? 'ky' : (language ?? 'en')) as Lang
  const [started, setStarted] = useState(false)
  const [mode, setMode] = useState<RoastMode>('roast')
  const [key, setKey] = useState(0)
  const [context, setContext] = useState<StrategyContext | null>(null)

  const [load, setLoad] = useState<'ok' | 'wait' | 'error'>('ok')

  // The paid session starts only when the coach has the student's real results.
  async function handleStart() {
    if (load === 'wait') return
    setLoad('wait')
    try {
      const ctx = await fetchStrategyContext()
      if (!ctx) { router.replace('/login'); return }
      setContext(ctx)
      setStarted(true)
      setLoad('ok')
    } catch { setLoad('error') }
  }

  if (load === 'error') return <div style={{ margin: 'auto', padding: 24 }}><LoadError onRetry={handleStart} /></div>

  if (!started) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <ReadyScreen mode={mode} onModeChange={setMode} onStart={handleStart} lang={lang} />
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <LiveScreen key={key} mode={mode} lang={lang} context={context} onExit={() => { setStarted(false); setKey(k => k + 1) }} />
    </div>
  )
}
