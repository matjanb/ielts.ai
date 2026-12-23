'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useStudents } from './useStudents'
import { StatusDot, StatusPill } from './StatusPill'
import { STATUS, STATUS_ORDER, ago, band, date, displayName, hasAccess, initials, PLAN, type CrmStatus, type CrmStudent } from './crm'

type Sort = 'new' | 'recent' | 'stale' | 'most'

const SORTS: Record<Sort, { label: string; fn: (a: CrmStudent, b: CrmStudent) => number }> = {
  new:    { label: 'Сначала новые', fn: (a, b) => (a.created_at < b.created_at ? 1 : -1) },
  recent: { label: 'Недавно занимались', fn: (a, b) => ((a.last_activity_at ?? '') < (b.last_activity_at ?? '') ? 1 : -1) },
  stale:  { label: 'Давно не заходили', fn: (a, b) => ((a.last_activity_at ?? '9') > (b.last_activity_at ?? '9') ? 1 : -1) },
  most:   { label: 'Больше всего заданий', fn: (a, b) => done(b) - done(a) },
}

const done = (s: CrmStudent) => s.tests_done + s.writing_done + s.speaking_done

export function StudentsClient({ initialStatus }: { initialStatus: CrmStatus | null }) {
  const router = useRouter()
  const { students, error } = useStudents()
  const [status, setStatus] = useState<CrmStatus | null>(initialStatus)
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<Sort>('new')

  const all = useMemo(() => (students ?? []).filter(s => !s.is_admin), [students])
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return all
      .filter(s => !status || s.status === status)
      .filter(s => !needle || s.email.toLowerCase().includes(needle) || (s.full_name ?? '').toLowerCase().includes(needle))
      .sort(SORTS[sort].fn)
  }, [all, status, q, sort])

  const pick = (st: CrmStatus | null) => {
    setStatus(st)
    router.replace(st ? `/admin/students?status=${st}` : '/admin/students', { scroll: false })
  }

  return (
    <>
      <div className="chips">
        <button className={`fchip${status === null ? ' on' : ''}`} onClick={() => pick(null)}>
          Все <span className="c">{all.length}</span>
        </button>
        {STATUS_ORDER.map(st => (
          <button key={st} className={`fchip${status === st ? ' on' : ''}`} onClick={() => pick(st)} title={STATUS[st].hint}>
            <StatusDot status={st} />{STATUS[st].label} <span className="c">{all.filter(s => s.status === st).length}</span>
          </button>
        ))}
      </div>

      {status && <p style={{ fontSize: 13, color: 'var(--text-3)', margin: '12px 0 0' }}>{STATUS[status].hint}.</p>}

      <div className="adm-tools">
        <input className="input" value={q} onChange={e => setQ(e.target.value)} placeholder="Поиск по имени или почте" />
        <select className="adm-select" value={sort} onChange={e => setSort(e.target.value as Sort)}>
          {(Object.keys(SORTS) as Sort[]).map(k => <option key={k} value={k}>{SORTS[k].label}</option>)}
        </select>
      </div>

      {error && <div className="adm-err">{error}</div>}

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="adm-tablewrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Ученик</th>
                <th>Статус</th>
                <th>Последняя активность</th>
                <th>Заданий</th>
                <th>Балл / цель</th>
                <th>Подписка</th>
                <th>Пришёл</th>
              </tr>
            </thead>
            <tbody>
              {!students ? (
                <tr><td colSpan={7} className="adm-empty">Загружаю учеников…</td></tr>
              ) : shown.length === 0 ? (
                <tr><td colSpan={7} className="adm-empty">Никого не нашёл</td></tr>
              ) : shown.map(s => (
                <tr key={s.id} onClick={() => router.push(`/admin/students/${s.id}`)}>
                  <td>
                    <div className="who">
                      <span className="ava">{initials(s)}</span>
                      <span style={{ minWidth: 0 }}>
                        <b>{displayName(s)}{s.telegram_linked && <span title="Подключил Telegram" style={{ marginLeft: 6, color: 'var(--info)', fontSize: 12 }}>TG</span>}</b>
                        <small>{s.email}</small>
                      </span>
                    </div>
                  </td>
                  <td><StatusPill status={s.status} /></td>
                  <td className="num" style={{ color: 'var(--text-2)' }}>{ago(s.last_activity_at)}</td>
                  <td className="num">{done(s) || <span style={{ color: 'var(--text-3)' }}>0</span>}</td>
                  <td className="num">{band(s.best_band)} <span style={{ color: 'var(--text-3)' }}>/ {band(s.target_band)}</span></td>
                  <td style={{ color: 'var(--text-2)', whiteSpace: 'nowrap' }}>
                    {hasAccess(s)
                      ? (s.lifetime_access ? 'навсегда' : `до ${date(s.subscription_expires_at)}`) + (s.subscription_plan ? ` · ${PLAN[s.subscription_plan] ?? s.subscription_plan}` : '')
                      : <span style={{ color: 'var(--text-3)' }}>нет</span>}
                  </td>
                  <td className="num" style={{ color: 'var(--text-3)', whiteSpace: 'nowrap' }}>{date(s.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {students && <p style={{ fontSize: 12.5, color: 'var(--text-3)', marginTop: 10 }}>Показано {shown.length} из {all.length}</p>}
    </>
  )
}
