'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Script from 'next/script'
import { track } from '@/lib/analytics/track'
import { trackView } from '@/components/analytics/TrackView'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { AiScoreNote } from '@/components/ui/AiScoreNote'
import { getUser } from '@/lib/services/auth'
import { getEntitlement } from '@/lib/services/entitlement'
import { countWords } from '@/lib/ielts/wordCount'
import { markKeptEssay } from '@/lib/utils/keptEssay'

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
const MIN_WORDS_ESSAY = 50
// Mini diagnostic: a few sentences typed on a phone — most mobile visitors
// don't have an essay at hand (200 page views → 2 submissions before this).
const MIN_WORDS_MINI = 30
const MAX_WORDS = 500

// The writing sample itself is always in English.
const MINI_PROMPTS = [
  'Some people prefer to study alone, while others learn better in a group. Which do you prefer, and why?',
  'Is it better to live in a big city or in a small town? Explain your choice.',
  'Some people believe technology makes our lives easier. Do you agree or disagree? Why?',
]

interface CheckerResult {
  band: number
  criteria: { task: number; coherence: number; lexical: number; grammar: number }
  teaserIssues: { quote: string; issue: string }[]
  totalIssues: number
  /** For a visitor without an account: the breakdown waits on the server to be opened after sign-up. */
  kept?: boolean
  /** For a signed-in student: the essay saved in the account, or null when saving failed. */
  id?: string | null
}

const card: React.CSSProperties = { background: 'var(--bg-elev)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)' }

// What is on the form right now. The page in another language is another
// address (/ru/essay-checker, /kz/essay-checker), so a change of language builds
// the form anew: without this the essay being typed, or a result that used up
// today's free check, would vanish with it. Lives only while a form is on the
// screen; leaving the page empties it.
interface Draft {
  taskType: '1' | '2'
  mode: 'essay' | 'mini'
  miniPrompt: string
  content: string
  result: CheckerResult | null
  limitHit: boolean
  /** a check is on its way: the form of the next language goes on waiting for it */
  loading: boolean
  /** which check that is, see `sent` */
  request: number | null
}
let draft: Draft | null = null
/** Checks sent from this page so far; the number of a check is its name. */
let sent = 0

// The form on the screen now. A check sent before a change of language answers
// to this one, not to the form that sent it and is gone: the answer is not lost
// and the day's free check is not spent for nothing. Only the form that took
// the check over hears of it: a visitor who left the page and came back to
// write another essay must not have it replaced by the old result.
interface Live {
  request: number | null
  setResult: (result: CheckerResult | null) => void
  setError: (error: string) => void
  setLimitHit: (hit: boolean) => void
  setLoading: (loading: boolean) => void
  t: (key: string) => string
}
let live: Live | null = null

// The part of Cloudflare's robot check this form uses.
interface Turnstile {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string
  reset: (widget: string) => void
  remove: (widget: string) => void
}
const turnstile = () => (window as unknown as { turnstile?: Turnstile }).turnstile

export function EssayCheckerForm() {
  const { t } = useLanguage()
  const [taskType, setTaskType] = useState<'1' | '2'>(() => draft?.taskType ?? '2')
  const [mode, setMode] = useState<'essay' | 'mini'>(() => draft?.mode ?? 'essay')
  const [miniPrompt] = useState(() => draft?.miniPrompt ?? MINI_PROMPTS[Math.floor(Math.random() * MINI_PROMPTS.length)])
  const [content, setContent] = useState(() => draft?.content ?? '')
  const [loading, setLoading] = useState(() => draft?.loading ?? false)
  const [result, setResult] = useState<CheckerResult | null>(() => draft?.result ?? null)
  const [error, setError] = useState('')
  const [limitHit, setLimitHit] = useState(() => draft?.limitHit ?? false)
  const [request, setRequest] = useState(() => (draft?.loading ? draft.request : null))

  useEffect(() => {
    const mine: Draft = { taskType, mode, miniPrompt, content, result, limitHit, loading, request }
    draft = mine
    // The form of the next language reads the draft before this one is taken
    // down, and then writes its own. If nobody did, the visitor has left the page.
    return () => { setTimeout(() => { if (draft === mine) draft = null }, 0) }
  }, [taskType, mode, miniPrompt, content, result, limitHit, loading, request])

  useEffect(() => {
    const mine: Live = { request, setResult, setError, setLimitHit, setLoading, t }
    live = mine
    return () => { if (live === mine) live = null }
  }, [t, request])

  const [token, setToken] = useState('')
  const turnstileRef = useRef<HTMLDivElement>(null)
  const widget = useRef<string | null>(null)

  // once for the page: a change of language builds the form anew, and trackView does not count that as a new view
  useEffect(() => { trackView('checker_viewed') }, [])

  // Checked when the page opens, so the button is already right when the result appears.
  const [visitor, setVisitor] = useState<Visitor>('guest')
  useEffect(() => {
    getUser().then(async ({ user }) => {
      if (!user) return
      // The link of a free account is right for everyone, so it also covers an unknown plan.
      setVisitor('free')
      if ((await getEntitlement()).subscribed) setVisitor('pro')
    }).catch(() => {})
  }, [])

  // The robot check is drawn each time the form comes on the screen: it leaves
  // with the form when a result is shown, and a second essay needs a new one.
  // Polling (rather than relying on Script.onLoad) handles a cached script that
  // never re-fires onLoad. Non-blocking: if it never loads, submit still works.
  const formShown = !result && !limitHit
  useEffect(() => {
    if (!SITE_KEY || !formShown) return
    let tries = 0
    const id = setInterval(() => {
      const ts = turnstile()
      if (ts && turnstileRef.current && turnstileRef.current.childElementCount === 0) {
        widget.current = ts.render(turnstileRef.current, {
          sitekey: SITE_KEY,
          callback: (t: string) => setToken(t),
          'expired-callback': () => setToken(''),
          'error-callback': () => setToken(''),
        })
        clearInterval(id)
      }
      if (++tries > 50) clearInterval(id) // give up after ~10s
    }, 200)
    return () => {
      clearInterval(id)
      // a token belongs to one check: the next form starts without one
      setToken('')
      if (widget.current) { try { turnstile()?.remove(widget.current) } catch { /* already gone */ } }
      widget.current = null
    }
  }, [formShown])

  const minWords = mode === 'mini' ? MIN_WORDS_MINI : MIN_WORDS_ESSAY
  const words = countWords(content)
  const tooShort = words > 0 && words < minWords
  // Captcha never blocks the button — it's verified server-side only if a token
  // is present (soft). The button lights as soon as there are enough words.
  const canSubmit = words >= minWords && !loading
  const lost = visitor === 'guest' && result?.kept === false
  // A signed-in student whose essay did not reach the account has no breakdown to open either.
  const unsaved = visitor !== 'guest' && !!result && !result.id

  async function submit() {
    if (!canSubmit) return
    setLoading(true); setError(''); setResult(null); setLimitHit(false)
    const id = ++sent
    setRequest(id)
    // the form on the screen, if it is the one waiting for this check
    const form = () => (live?.request === id ? live : null)
    track('checker_submitted', { taskType, words, mode })
    try {
      const res = await fetch('/api/checker/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          taskType: mode === 'mini' ? '2' : taskType,
          mode,
          ...(mode === 'mini' ? { prompt: miniPrompt } : {}),
          turnstileToken: token,
        }),
      })
      // from here on the form is the one on the screen, which after a change of
      // language is not the one that sent the essay
      if (res.status === 429) { form()?.setLimitHit(true); return }
      const data = await res.json()
      if (!res.ok) { const f = form(); f?.setError(data.error ?? f.t('checker.errGeneric')); return }
      form()?.setResult(data as CheckerResult)
      // The cabinet offers this essay after sign-up only if it really waits there.
      if (data.kept === true) markKeptEssay()
      track('checker_result_viewed', { band: data.band })
    } catch {
      const f = form(); f?.setError(f.t('checker.errNetwork'))
    } finally {
      form()?.setLoading(false)
      // The token went with this check and cannot be used again. If the form is
      // still there (an error), ask for a new one; a form that left takes its
      // widget with it.
      setToken('')
      if (widget.current) { try { turnstile()?.reset(widget.current) } catch { /* the widget is gone */ } }
    }
  }

  return (
    <div>
      {SITE_KEY && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />}

      {/* ── Input ─────────────────────────────────────────────────────────────── */}
      {!result && !limitHit && (
        <div style={{ ...card, padding: 'clamp(16px, 4vw, 24px)' }}>
          {mode === 'essay' ? (
            <>
              <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                {(['1', '2'] as const).map(tt => (
                  <button key={tt} onClick={() => setTaskType(tt)} style={{
                    flex: 1, padding: '10px', minHeight: 44, borderRadius: 'var(--radius-btn)', fontSize: 14, fontWeight: 600, cursor: 'pointer',
                    border: `1px solid ${taskType === tt ? 'var(--accent)' : 'var(--border-strong)'}`,
                    background: taskType === tt ? 'var(--accent-soft)' : 'var(--bg-elev)',
                    color: taskType === tt ? 'var(--accent)' : 'var(--text)',
                  }}>Writing Task {tt}</button>
                ))}
              </div>

              <p style={{ fontSize: 12.5, color: 'var(--text-3)', margin: '0 0 10px' }}>
                {taskType === '1' ? t('checker.task1Hint') : t('checker.task2Hint')}
              </p>
            </>
          ) : (
            <div style={{ padding: '12px 14px', borderRadius: 12, background: 'var(--accent-soft)', marginBottom: 12 }}>
              <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--accent)', marginBottom: 4 }}>
                {t('checker.topic')}
              </div>
              <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--text)', lineHeight: 1.45 }}>{miniPrompt}</div>
            </div>
          )}

          <textarea
            value={content}
            onChange={e => setContent(e.target.value)}
            placeholder={mode === 'mini' ? t('checker.phMini') : t('checker.phEssay')}
            rows={mode === 'mini' ? 6 : 12}
            style={{
              // 16px keeps iOS Safari from zooming into the field.
              width: '100%', resize: 'vertical', padding: 14, borderRadius: 12, fontSize: 16, lineHeight: 1.6,
              border: '1px solid var(--border-strong)', background: 'var(--bg)', color: 'var(--text)',
              outline: 'none', fontFamily: 'var(--font-sans)',
            }}
          />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, fontSize: 13 }}>
            <span style={{ color: tooShort ? 'var(--danger)' : words > MAX_WORDS ? 'var(--warn)' : 'var(--text-3)', fontVariantNumeric: 'tabular-nums' }}>
              {t('checker.words', { n: String(words) })} {tooShort ? t('checker.need', { n: String(minWords) }) : words > MAX_WORDS ? t('checker.max', { n: String(MAX_WORDS) }) : ''}
            </span>
            <button
              onClick={() => { setMode(m => m === 'mini' ? 'essay' : 'mini') }}
              style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: 13, fontWeight: 600, cursor: 'pointer', padding: '8px 0', textAlign: 'right' }}
            >
              {mode === 'mini' ? t('checker.toEssay') : t('checker.toMini')}
            </button>
          </div>

          {SITE_KEY && <div ref={turnstileRef} style={{ marginTop: 14 }} />}
          {error && <div role="alert" style={{ color: 'var(--danger)', fontSize: 13, marginTop: 10 }}>{error}</div>}

          <button onClick={submit} disabled={!canSubmit} style={{
            marginTop: 16, width: '100%', minHeight: 50, padding: 14, borderRadius: 'var(--radius-btn)', fontSize: 15, fontWeight: 700, border: 'none',
            background: canSubmit ? 'var(--accent)' : 'var(--bg-soft)', color: canSubmit ? 'var(--accent-fg)' : 'var(--text-3)',
            cursor: canSubmit ? 'pointer' : 'default',
          }}>
            {loading ? t('checker.analysing') : words < minWords ? t('checker.addMore', { n: String(minWords - words) }) : t('checker.submit')}
          </button>
        </div>
      )}

      {/* ── Rate-limit → signup ───────────────────────────────────────────────── */}
      {limitHit && (
        <div style={{ ...card, padding: 28, textAlign: 'center' }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 8px' }}>{t('checker.limitT')}</h2>
          <p style={{ color: 'var(--text-2)', margin: '0 0 20px' }}>{t('checker.limitS')}</p>
          <SignupCta visitor={visitor} />
        </div>
      )}

      {/* ── Result (the conversion moment) ────────────────────────────────────── */}
      {result && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div style={{ ...card, padding: 28, textAlign: 'center' }}>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-3)' }}>{t('checker.band')}</div>
            <div style={{ fontFamily: 'var(--font-display)', fontStyle: 'normal', fontSize: 72, lineHeight: 1, color: 'var(--accent)', fontWeight: 600, margin: '6px 0 16px' }}>
              {result.band.toFixed(1)}
            </div>
            <AiScoreNote style={{ marginBottom: 18 }} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 8 }}>
              {([[t('checker.cTask'), result.criteria.task], [t('checker.cCoherence'), result.criteria.coherence], [t('checker.cLexical'), result.criteria.lexical], [t('checker.cGrammar'), result.criteria.grammar]] as const).map(([label, v]) => (
                <div key={label} style={{ padding: '10px 6px', background: 'var(--bg-soft)', borderRadius: 10 }}>
                  <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text)', fontVariantNumeric: 'tabular-nums' }}>{v.toFixed(1)}</div>
                  <div style={{ fontSize: 10.5, color: 'var(--text-3)', marginTop: 2 }}>{label}</div>
                </div>
              ))}
            </div>
          </div>

          {result.teaserIssues.length > 0 && (
            <div style={{ ...card, padding: 24 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 12px' }}>{t('checker.issues')}</h3>
              <div style={{ display: 'grid', gap: 10 }}>
                {result.teaserIssues.map((iss, i) => (
                  <div key={i} style={{ fontSize: 13.5, lineHeight: 1.5 }}>
                    <span style={{ color: 'var(--danger)', fontStyle: 'normal' }}>“{iss.quote}”</span>{' — '}
                    <span style={{ color: 'var(--text-2)' }}>{iss.issue}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Gated value — teaser, blurred, behind signup */}
          <div style={{ ...card, padding: 24, position: 'relative', overflow: 'hidden' }}>
            <div aria-hidden style={{ filter: 'blur(5px)', userSelect: 'none', pointerEvents: 'none', opacity: 0.6 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: '0 0 10px' }}>{t('checker.fullT')}</h3>
              <p style={{ fontSize: 13.5, color: 'var(--text-2)', margin: 0, lineHeight: 1.6 }}>
                {t('checker.fullS', { n: String(result.totalIssues) })}
              </p>
            </div>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, textAlign: 'center', padding: 20, background: 'color-mix(in srgb, var(--bg-elev) 55%, transparent)' }}>
              {/* A visitor whose breakdown could not be kept is not promised it. */}
              <div style={{ fontSize: 16, fontWeight: 700 }}>{t(lost || unsaved ? 'checker.gateLostT' : 'checker.gateT')}</div>
              {!unsaved && <div style={{ fontSize: 13, color: 'var(--text-2)' }}>{lost ? t('checker.gateLostS') : t('checker.gateS', { n: String(result.totalIssues) })}</div>}
              <SignupCta visitor={visitor} essayId={result.id ?? undefined} />
            </div>
          </div>

          <button onClick={() => { setResult(null); setContent('') }} style={{
            justifySelf: 'center', padding: '10px 18px', borderRadius: 'var(--radius-btn)', fontSize: 13, fontWeight: 600,
            background: 'transparent', border: '1px solid var(--border-strong)', color: 'var(--text-2)', cursor: 'pointer',
          }}>
            {t('checker.again')}
          </button>
        </div>
      )}
    </div>
  )
}

type Visitor = 'guest' | 'free' | 'pro'

/**
 * Sign-up for visitors. People with an account go to the page they can use: Writing is closed
 * on the free plan, so after a check they open the essay page, which every account can read.
 */
function SignupCta({ visitor, essayId }: { visitor: Visitor; essayId?: string }) {
  const { t } = useLanguage()
  const open = visitor !== 'guest' && !!essayId
  const href = visitor === 'guest' ? '/signup' : open ? `/dashboard/essay/${essayId}` : visitor === 'pro' ? '/dashboard/writing' : '/dashboard'
  const label = visitor === 'guest' ? 'checker.signup' : open ? 'checker.openFull' : visitor === 'pro' ? 'checker.signedIn' : 'checker.signedInFree'
  return (
    <Link href={href} onClick={() => { if (visitor === 'guest') track('checker_signup_cta_clicked') }} style={{
      display: 'inline-flex', alignItems: 'center', gap: 8, padding: '12px 22px', borderRadius: 'var(--radius-btn)',
      fontSize: 14, fontWeight: 700, background: 'var(--accent)', color: 'var(--accent-fg)', textDecoration: 'none',
    }}>
      {t(label)}
    </Link>
  )
}
