'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { useToast } from '@/lib/toast'
import { getEntitlement } from '@/lib/services/entitlement'
import { formatDate } from '@/lib/i18n/format'
import { SkRows } from '@/components/ui/Skeleton'
import { CODE_LENGTH, cleanCode, type Outcome, type Result } from '@/lib/games/challenge'
import '@/components/games/games.css'
import { Empty } from '@/components/ui/Empty'

interface Item {
  id: string; code: string; testId: string; title: string; type: 'reading' | 'listening'; createdAt: string
  joined: boolean; friend: string | null; mine: Result | null; theirs: Result | null; friendDone: boolean; outcome: Outcome
}

const ERRORS = ['not_found', 'own', 'taken', 'pro_test', 'limit', 'no_test']

export default function ChallengePage() {
  const { t, language } = useLanguage()
  const { toast } = useToast()
  const [items, setItems] = useState<Item[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [type, setType] = useState<'reading' | 'listening'>('reading')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [made, setMade] = useState('')
  const [pro, setPro] = useState(false)
  const [friendPro, setFriendPro] = useState(false)
  const [allTaken, setAllTaken] = useState(false)

  // Plan unknown: the box stays hidden and a free test is chosen, which suits everyone.
  useEffect(() => { getEntitlement().then(e => setPro(e.subscribed)).catch(() => {}) }, [])

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/challenge', { cache: 'no-store' })
      if (!res.ok) throw new Error()
      setItems((await res.json()).challenges)
      setFailed(false)
    } catch { setFailed(true) }
  }, [])

  // The friend finishes on their own device: read again when this tab is looked at.
  useEffect(() => {
    load()
    const onShow = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [load])

  const send = async (method: 'POST' | 'PUT', body: object) => {
    setBusy(true); setProblem(''); setAllTaken(false)
    try {
      const res = await fetch('/api/challenge', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const data = await res.json().catch(() => ({}))
      if (data.error === 'all_taken') { setAllTaken(true); return null }
      if (!res.ok) { setProblem(t('challenge.err_' + (ERRORS.includes(data.error) ? data.error : 'other'))); return null }
      await load()
      return data as { code?: string }
    } catch {
      setProblem(t('challenge.err_other'))
      return null
    } finally { setBusy(false) }
  }

  const create = async (again = false) => {
    setMade('')
    const data = await send('POST', { type, friendPro: pro && friendPro, again })
    if (data?.code) setMade(data.code)
  }
  const join = async () => { if (await send('PUT', { code })) { setCode(''); toast(t('challenge.joined')) } }
  const copy = async (value: string) => {
    try { await navigator.clipboard.writeText(value); toast(t('challenge.copied')) } catch { /* the code is on screen */ }
  }

  const title = { fontSize: 18, margin: 0, color: 'var(--text)' }
  const note = { margin: '4px 0 16px', fontSize: 14, color: 'var(--text-2)' }

  return (
    <div className="hub-page">
      <h1 style={{ fontSize: 32, margin: 0, color: 'var(--text)' }}>{t('challenge.title')}</h1>
      <p style={{ color: 'var(--text-2)', margin: '6px 0 0' }}>{t('challenge.sub')}</p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: 16, marginTop: 28 }}>
        <div className="card" style={{ padding: 24 }}>
          <h2 style={title}>{t('challenge.createTitle')}</h2>
          <p style={note}>{t('challenge.createSub')}</p>
          <select className="input" value={type} onChange={e => { setType(e.target.value as 'reading' | 'listening'); setAllTaken(false) }} aria-label={t('challenge.section')} style={{ width: '100%', marginBottom: 12 }}>
            <option value="reading">Reading</option>
            <option value="listening">Listening</option>
          </select>
          {pro && (
            <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 14, fontSize: 14, lineHeight: 1.45, color: 'var(--text)', cursor: 'pointer' }}>
              <input type="checkbox" checked={friendPro} onChange={e => { setFriendPro(e.target.checked); setAllTaken(false) }} style={{ width: 18, height: 18, flex: 'none', margin: '1px 0 0', accentColor: 'var(--accent)' }} />
              <span>{t('challenge.friendPro')}<span style={{ display: 'block', fontSize: 13, color: 'var(--text-2)' }}>{t('challenge.friendProNote')}</span></span>
            </label>
          )}
          <button type="button" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => create()} disabled={busy}>{t('challenge.generate')}</button>
          {allTaken && (
            <div role="status" className="gm-result near">
              {t(pro && !friendPro ? 'challenge.allTakenPro' : 'challenge.allTaken')}
              <button type="button" className="btn" onClick={() => create(true)} disabled={busy} style={{ display: 'flex', marginTop: 10, whiteSpace: 'normal' }}>{t('challenge.takeAgain')}</button>
            </div>
          )}
          {made && (
            <div role="status" style={{ marginTop: 16, textAlign: 'center' }}>
              <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: '.3em', color: 'var(--text)', userSelect: 'all' }}>{made}</div>
              <button type="button" className="btn" onClick={() => copy(made)} style={{ marginTop: 8 }}>{t('challenge.copy')}</button>
            </div>
          )}
        </div>

        <form className="card" style={{ padding: 24 }} onSubmit={e => { e.preventDefault(); join() }}>
          <h2 style={title}>{t('challenge.joinTitle')}</h2>
          <p style={note}>{t('challenge.joinSub')}</p>
          <input className="input" value={code} onChange={e => setCode(cleanCode(e.target.value).slice(0, CODE_LENGTH))} aria-label={t('challenge.code')} placeholder={t('challenge.code')}
            autoComplete="off" spellCheck={false} style={{ width: '100%', textAlign: 'center', fontSize: 22, fontWeight: 700, letterSpacing: '.2em', marginBottom: 12 }} />
          <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={busy || code.length !== CODE_LENGTH}>{t('challenge.join')}</button>
        </form>
      </div>

      {problem && <p role="alert" style={{ color: 'var(--danger)', marginTop: 14 }}>{problem}</p>}

      <h2 style={{ ...title, margin: '32px 0 12px' }}>{t('challenge.list')}</h2>
      {failed && <p role="alert" style={{ color: 'var(--danger)' }}>{t('challenge.err_other')} <button type="button" className="btn" onClick={load}>{t('challenge.retry')}</button></p>}
      {!items && !failed && <SkRows n={3} h={96} />}
      {items?.length === 0 && <div className="card"><Empty art="questions" text={t('challenge.empty')} /></div>}
      <div style={{ display: 'grid', gap: 12 }}>
        {items?.map(c => (
          <div key={c.id} className="card" style={{ padding: 20, display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, color: 'var(--text)' }}>{c.title}</div>
              <div style={{ fontSize: 13, color: 'var(--text-2)' }}>
                {formatDate(c.createdAt, language)} · {t('challenge.code')} <b style={{ userSelect: 'all' }}>{c.code}</b>
              </div>
            </div>
            <div style={{ fontSize: 14, color: 'var(--text)' }}>
              <div>{t('challenge.you')}: <b>{c.mine ? `${c.mine.score}${c.mine.band ? ` · ${c.mine.band}` : ''}` : '—'}</b></div>
              <div>{c.friend ?? t('challenge.friend')}: <b>{c.theirs ? `${c.theirs.score}${c.theirs.band ? ` · ${c.theirs.band}` : ''}` : !c.joined ? t('challenge.notJoined') : c.friendDone ? t('challenge.hidden') : '—'}</b></div>
            </div>
            {c.outcome !== 'waiting'
              ? <span className="chip" style={{ background: `var(--mark-${c.outcome === 'win' ? 'g' : c.outcome === 'loss' ? 'r' : 'y'})`, color: 'var(--text)' }}>{t('challenge.' + c.outcome)}</span>
              : !c.mine
                ? <Link className="btn btn-primary" href={`/${c.type}/${c.testId}`}>{t('challenge.take')}</Link>
                : <span className="chip">{t('challenge.waiting')}</span>}
          </div>
        ))}
      </div>
    </div>
  )
}
