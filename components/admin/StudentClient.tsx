'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { StatusPill } from './StatusPill'
import { cachedStudent } from './useStudents'
import { LANG, PLAN, STATUS, ago, band, date, dateTime, displayName, hasAccess, initials, type CrmStudent } from './crm'

interface Note { id: string; body: string; created_at: string }
interface Item { at: string; kind: 'test' | 'writing' | 'speaking' | 'coach' | 'payment' | 'signup'; title: string; detail?: string | null; band?: number | null }

const ICON: Record<Item['kind'], string> = { test: 'T', writing: 'W', speaking: 'S', coach: 'AI', payment: '$', signup: '★' }

type Period = 'month' | '3months' | 'year' | 'forever' | 'revoke'
const PERIODS: { v: Period; label: string }[] = [
  { v: 'month', label: 'Дать доступ на 1 месяц' },
  { v: '3months', label: 'Дать доступ на 3 месяца' },
  { v: 'year', label: 'Дать доступ на 1 год' },
  { v: 'forever', label: 'Дать доступ навсегда' },
  { v: 'revoke', label: 'Забрать доступ' },
]

export function StudentClient({ id }: { id: string }) {
  // Show what the list already knows at once; history and notes follow.
  const [student, setStudent] = useState<CrmStudent | null>(() => cachedStudent(id))
  const [loaded, setLoaded] = useState(false)
  const [notes, setNotes] = useState<Note[]>([])
  const [timeline, setTimeline] = useState<Item[]>([])
  const [error, setError] = useState('')
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [period, setPeriod] = useState<Period | ''>('')
  const [granting, setGranting] = useState(false)
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/admin/crm/students/${id}`)
      const d = await r.json()
      if (!r.ok) { setError(d.error === 'Not found' ? 'Такого ученика нет' : d.error ?? 'Не удалось загрузить'); return }
      setStudent(d.student); setNotes(d.notes ?? []); setTimeline(d.timeline ?? []); setLoaded(true)
    } catch { setError('Нет связи с сервером') }
  }, [id])

  // eslint-disable-next-line react-hooks/set-state-in-effect -- initial load
  useEffect(() => { load() }, [load])

  async function addNote() {
    const body = draft.trim()
    if (!body) return
    setSaving(true)
    try {
      const r = await fetch(`/api/admin/crm/students/${id}/notes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body }) })
      const d = await r.json()
      if (r.ok) { setNotes(n => [d.note, ...n]); setDraft('') } else setMsg(d.error ?? 'Не сохранилось')
    } finally { setSaving(false) }
  }

  async function removeNote(noteId: string) {
    if (!confirm('Удалить заметку?')) return
    const r = await fetch(`/api/admin/crm/students/${id}/notes?note=${noteId}`, { method: 'DELETE' })
    if (r.ok) setNotes(n => n.filter(x => x.id !== noteId))
  }

  async function grant() {
    if (!period) return
    const label = PERIODS.find(p => p.v === period)!.label.toLowerCase()
    if (!confirm(`${label[0].toUpperCase()}${label.slice(1)}?`)) return
    setGranting(true); setMsg('')
    try {
      const r = await fetch('/api/admin/subscription', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: id, period }) })
      const d = await r.json()
      if (!r.ok) setMsg(d.error ?? 'Не получилось')
      else { setMsg('Готово, доступ обновлён'); setPeriod(''); load() }
    } finally { setGranting(false) }
  }

  if (error) return <div className="card adm-card"><div className="adm-err">{error}</div><Link href="/admin/students" className="adm-btn ghost" style={{ marginTop: 10 }}>← Ко всем ученикам</Link></div>
  if (!student) return <div className="adm-empty">Загружаю…</div>

  const s = student
  const access = hasAccess(s)
  const facts: [string, string][] = [
    ['Пришёл', date(s.created_at)],
    ['Почта', s.email_confirmed_at ? 'подтверждена' : 'не подтверждена'],
    ['Последний вход', ago(s.last_sign_in_at)],
    ['Последнее задание', ago(s.last_activity_at)],
    ['Тестов', String(s.tests_done)],
    ['Эссе', String(s.writing_done)],
    ['Speaking', String(s.speaking_done)],
    ['Лучший балл', band(s.best_band)],
    ['Цель', band(s.target_band)],
    ['Страна', s.country ?? '—'],
    ['Язык сайта', s.preferred_language ? LANG[s.preferred_language] ?? s.preferred_language : '—'],
    ['Telegram', s.telegram_linked ? 'подключён' : 'нет'],
  ]

  return (
    <>
      <Link href="/admin/students" style={{ fontSize: 13, color: 'var(--text-3)' }}>← Все ученики</Link>

      <div className="card adm-card" style={{ marginTop: 12 }}>
        <div className="stu-top">
          <span className="ava lg">{initials(s)}</span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2>{displayName(s)}</h2>
            <div style={{ color: 'var(--text-3)', fontSize: 13.5, overflowWrap: 'anywhere' }}>{s.email}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <StatusPill status={s.status} />
            <div style={{ fontSize: 12.5, color: 'var(--text-3)', marginTop: 6 }}>{STATUS[s.status].hint}</div>
          </div>
        </div>
        <div className="facts" style={{ marginTop: 20 }}>
          {facts.map(([k, v]) => <div key={k}><div className="k">{k}</div><div className="v">{v}</div></div>)}
        </div>
      </div>

      <div className="stu-cols">
        <div className="card adm-card">
          <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 700 }}>История</h3>
          {!loaded ? <div className="adm-empty">Загружаю историю…</div> : timeline.length === 0 ? <div className="adm-empty">Пока ничего</div> : (
            <ul className="tl">
              {timeline.map((it, i) => (
                <li key={i}>
                  <span className="ico" style={it.kind === 'payment' ? { background: 'var(--mark-y)', color: 'var(--text)', fontWeight: 700 } : undefined}>{ICON[it.kind]}</span>
                  <div style={{ minWidth: 0 }}>
                    <div className="t">{it.title}</div>
                    {it.detail && <div className="d">{it.detail}</div>}
                  </div>
                  <div className="r">
                    {dateTime(it.at)}
                    {it.band != null && <div><span className="b">{band(it.band)}</span></div>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div style={{ display: 'grid', gap: 16 }}>
          <div className="card adm-card">
            <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 700 }}>Доступ</h3>
            <div style={{ fontSize: 14, marginBottom: 12 }}>
              {access
                ? <>Есть доступ {s.lifetime_access ? 'навсегда' : `до ${date(s.subscription_expires_at)}`}{s.subscription_plan ? ` · ${PLAN[s.subscription_plan] ?? s.subscription_plan}` : ''}{s.subscription_source === 'paddle' ? ' · оплата через Paddle' : ''}</>
                : <span style={{ color: 'var(--text-3)' }}>Нет подписки{s.has_paid ? ', но раньше платил' : ''}</span>}
            </div>
            <select className="adm-select" style={{ width: '100%' }} value={period} onChange={e => setPeriod(e.target.value as Period)}>
              <option value="">Изменить доступ…</option>
              {PERIODS.map(p => <option key={p.v} value={p.v}>{p.label}</option>)}
            </select>
            <button className="adm-btn" style={{ width: '100%', marginTop: 8 }} disabled={!period || granting} onClick={grant}>
              {granting ? 'Сохраняю…' : 'Применить'}
            </button>
            {s.subscription_source === 'paddle' && access && (
              <p style={{ fontSize: 12, color: 'var(--text-3)', margin: '8px 0 0' }}>Это меняет доступ только на сайте. Саму подписку в Paddle (списания) это не отменяет.</p>
            )}
            {msg && <p style={{ fontSize: 13, margin: '8px 0 0' }}>{msg}</p>}
          </div>

          <div className="card adm-card">
            <h3 style={{ margin: '0 0 6px', fontSize: 16, fontWeight: 700 }}>Заметки</h3>
            <p style={{ fontSize: 12.5, color: 'var(--text-3)', margin: '0 0 10px' }}>Видишь только ты. Ученик их не видит.</p>
            <textarea className="input" rows={3} value={draft} onChange={e => setDraft(e.target.value)} placeholder="Например: написал в Telegram, обещал вернуться в понедельник" style={{ resize: 'vertical', fontSize: 14 }} />
            <button className="adm-btn" style={{ width: '100%', marginTop: 8 }} disabled={!draft.trim() || saving} onClick={addNote}>
              {saving ? 'Сохраняю…' : 'Добавить заметку'}
            </button>
            <div style={{ marginTop: 8 }}>
              {notes.map(n => (
                <div key={n.id} className="note">
                  <div className="m"><span>{dateTime(n.created_at)}</span><button onClick={() => removeNote(n.id)} style={{ color: 'var(--text-3)', fontSize: 12 }}>удалить</button></div>
                  {n.body}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
