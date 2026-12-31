'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { getUser } from '@/lib/services/auth'
import { getProfile } from '@/lib/services/user'
import { CAPY_PAGES, isCapyPath, type CapyPath } from '@/lib/capy/pages'
import { isQuiet } from '@/lib/quiet'
import { CapyFace } from './CapyFace'

// Capy, the site guide: a round button in the corner of the cabinet that opens a
// small chat. The student asks where something is or how it works, /api/capy
// answers and names the pages to open. The chat lives in this component only:
// it survives moving between pages and is gone after a reload.

type Turn = { role: 'user' | 'assistant'; content: string; pages?: CapyPath[] }

const MAX_LEN = 500
const PAGE_KEY = Object.fromEntries(CAPY_PAGES.map(p => [p.path, p.key])) as Record<CapyPath, string>
// Pages with a live voice call: a chat button over them would only be in the way
const BUSY = /^\/dashboard\/(bro|roast)/

/** `raised` lifts the button above the phone's bottom tab bar; `hidden` is the layout's own reason to hide it. */
export function Capy({ raised = false, hidden = false }: { raised?: boolean; hidden?: boolean }) {
  const { t, language } = useLanguage()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [turns, setTurns] = useState<Turn[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<'limit' | 'error' | null>(null)
  const [name, setName] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  // The first name for the greeting comes from the profile, as on the overview
  useEffect(() => {
    let alive = true
    getUser().then(({ user }) => user ? getProfile(user.id) : null)
      .then(p => { if (alive) setName(p?.full_name?.trim().split(/\s+/)[0] ?? '') })
      .catch(() => { /* the greeting simply goes without a name */ })
    return () => { alive = false }
  }, [])

  useEffect(() => { if (open) input.current?.focus() }, [open])
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }) }, [turns, busy, problem, open])

  const off = hidden || isQuiet(pathname) || BUSY.test(pathname ?? '')
  if (off) return null

  const close = () => { setOpen(false); button.current?.focus() }

  async function ask(question: string) {
    const q = question.trim().slice(0, MAX_LEN)
    if (!q || busy) return
    const next: Turn[] = [...turns, { role: 'user', content: q }]
    setTurns(next); setText(''); setProblem(null); setBusy(true)
    try {
      const res = await fetch('/api/capy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang: language, messages: next.map(({ role, content }) => ({ role, content })) }),
      })
      if (!res.ok) throw new Error(res.status === 429 ? 'limit' : 'error')
      const data: { reply?: unknown; pages?: unknown } = await res.json()
      if (typeof data.reply !== 'string' || !data.reply.trim()) throw new Error('error')
      const pages = Array.isArray(data.pages) ? data.pages.filter(isCapyPath).slice(0, 3) : []
      setTurns([...next, { role: 'assistant', content: data.reply.trim(), pages }])
    } catch (e) {
      // The question did not go through: take it out of the chat and hand it back to the field
      setTurns(turns); setText(q)
      setProblem(e instanceof Error && e.message === 'limit' ? 'limit' : 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {!open && (
        <button ref={button} type="button" className="capy-btn" data-raised={raised} onClick={() => setOpen(true)} aria-label={t('capy.open')} aria-haspopup="dialog">
          <span className="capy-ring"><CapyFace size={54} /></span>
          <span className="capy-name">Capy</span>
        </button>
      )}

      {open && (
        <div className="capy-panel" role="dialog" aria-label="Capy" onKeyDown={e => { if (e.key === 'Escape') close() }}>
          <header>
            <span className="capy-ring sm"><CapyFace size={38} /></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>Capy</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-2)' }}>{t('capy.role')}</div>
            </div>
            {turns.length > 0 && (
              <button type="button" className="capy-icon" onClick={() => { setTurns([]); setProblem(null); input.current?.focus() }} aria-label={t('capy.reset')} title={t('capy.reset')} disabled={busy}>
                <svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>
              </button>
            )}
            <button type="button" className="capy-icon" onClick={close} aria-label={t('capy.close')} title={t('capy.close')}>
              <svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
            </button>
          </header>

          <div ref={log} className="capy-log" aria-live="polite">
            <p className="capy-msg">{name ? t('capy.hello', { name }) : t('capy.helloNoName')}</p>
            {turns.length === 0 && (
              <div className="capy-chips">
                {['q1', 'q2', 'q3'].map(k => (
                  <button key={k} type="button" onClick={() => ask(t(`capy.${k}`))} disabled={busy}>{t(`capy.${k}`)}</button>
                ))}
              </div>
            )}
            {turns.map((m, i) => (
              <div key={i} style={{ display: 'contents' }}>
                <p className={m.role === 'user' ? 'capy-msg me' : 'capy-msg'}>{m.content}</p>
                {m.pages && m.pages.length > 0 && (
                  <div className="capy-chips go">
                    {m.pages.map(path => (
                      <Link key={path} href={path} onClick={() => setOpen(false)}>{t(PAGE_KEY[path])} →</Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {busy && <p className="capy-msg capy-dots" aria-label={t('capy.thinking')}><i /><i /><i /></p>}
            {problem && <p className="capy-msg warn" role="alert">{t(`capy.${problem}`)}</p>}
          </div>

          <form onSubmit={e => { e.preventDefault(); ask(text) }}>
            <input ref={input} className="input" value={text} onChange={e => setText(e.target.value)} maxLength={MAX_LEN}
              placeholder={t('capy.placeholder')} aria-label={t('capy.placeholder')} autoComplete="off" enterKeyHint="send" />
            <button type="submit" className="capy-send" disabled={busy || !text.trim()} aria-label={t('capy.send')} title={t('capy.send')}>
              <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/></svg>
            </button>
          </form>
          <p className="capy-note">{t('capy.note')}</p>
        </div>
      )}
    </>
  )
}
