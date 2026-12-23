'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { FunnelPanel } from '@/app/admin/FunnelPanel'
import { useStudents } from './useStudents'
import { StatusDot } from './StatusPill'
import { STATUS, STATUS_ORDER, ago, displayName, type CrmStatus, type CrmStudent } from './crm'

interface Stats { total_users: number; active_subscribers: number; new_today: number; new_7d: number; ai_today: number; writing_total: number; speaking_total: number; attempts_total: number }

const DAY = 864e5

function Attention({ title, hint, list, when, status }: { title: string; hint: string; list: CrmStudent[]; when: (s: CrmStudent) => string; status: CrmStatus }) {
  return (
    <div className="card adm-card">
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{title}</h3>
        <Link href={`/admin/students?status=${status}`} style={{ fontSize: 12.5, color: 'var(--text-3)' }}>все →</Link>
      </div>
      <p style={{ margin: '2px 0 8px', fontSize: 12.5, color: 'var(--text-3)' }}>{hint}</p>
      <div className="attn">
        {list.length === 0 ? <div className="adm-empty" style={{ padding: 14 }}>Никого, отлично</div> : list.map(s => (
          <Link key={s.id} href={`/admin/students/${s.id}`}>
            <StatusDot status={s.status} />
            <b style={{ fontSize: 13.5, fontWeight: 600 }}>{displayName(s)}</b>
            <span className="when">{when(s)}</span>
          </Link>
        ))}
      </div>
    </div>
  )
}

export function OverviewClient() {
  const { students, error } = useStudents()
  const [stats, setStats] = useState<Stats | null>(null)
  const [now] = useState(() => Date.now())
  useEffect(() => {
    fetch('/api/admin/stats').then(r => r.json()).then(d => setStats(d.stats ?? null)).catch(() => {})
  }, [])

  const list = (students ?? []).filter(s => !s.is_admin)
  const count = (st: CrmStatus) => list.filter(s => s.status === st).length
  const total = list.length
  const paying = count('paying')
  const new7 = list.filter(s => now - new Date(s.created_at).getTime() < 7 * DAY).length
  const active = count('active') + list.filter(s => s.status === 'paying' && s.last_activity_at && now - new Date(s.last_activity_at).getTime() < 7 * DAY).length
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0)

  const byRecent = (a: CrmStudent, b: CrmStudent) => (a.created_at < b.created_at ? 1 : -1)
  const idle = list.filter(s => s.status === 'idle').sort(byRecent).slice(0, 5)
  const cooling = list.filter(s => s.status === 'cooling').sort((a, b) => ((a.last_activity_at ?? '') < (b.last_activity_at ?? '') ? 1 : -1)).slice(0, 5)
  const expiring = list
    .filter(s => s.status === 'paying' && !s.lifetime_access && s.subscription_expires_at && new Date(s.subscription_expires_at).getTime() - now < 10 * DAY)
    .sort((a, b) => ((a.subscription_expires_at ?? '') > (b.subscription_expires_at ?? '') ? 1 : -1)).slice(0, 5)

  return (
    <>
      {error && <div className="adm-err">{error}</div>}
      <div className="adm-grid">
        <div className="card adm-kpi"><div className="k">Всего учеников</div><div className="v">{students ? total : '—'}</div><div className="s">+{new7} за 7 дней</div></div>
        <div className="card adm-kpi hl"><div className="k">Платят</div><div className="v">{students ? paying : '—'}</div><div className="s">{pct(paying)}% от всех</div></div>
        <div className="card adm-kpi"><div className="k">Занимаются</div><div className="v">{students ? active : '—'}</div><div className="s">были за последние 7 дней</div></div>
        <div className="card adm-kpi"><div className="k">Не начали</div><div className="v">{students ? count('unconfirmed') + count('idle') : '—'}</div><div className="s">ни одного задания</div></div>
      </div>

      <section className="adm-section">
        <h2>Где сейчас ученики</h2>
        <p className="lead">Каждый ученик в одном статусе. Нажми на строку, чтобы увидеть, кто это.</p>
        <div className="card adm-card">
          <div className="life">
            {STATUS_ORDER.map(st => count(st) > 0 && (
              <span key={st} title={`${STATUS[st].label}: ${count(st)}`} style={{ width: `${pct(count(st))}%`, minWidth: 6, background: STATUS[st].color, opacity: STATUS[st].filled ? 1 : 0.45 }} />
            ))}
          </div>
          <div className="life-legend">
            {STATUS_ORDER.map(st => (
              <Link key={st} href={`/admin/students?status=${st}`} className="life-row" title={STATUS[st].hint}>
                <StatusDot status={st} />
                <span className="l">{STATUS[st].label}</span>
                <span className="n">{count(st)}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="adm-section">
        <h2>Кому стоит написать</h2>
        <p className="lead">Тех, кто вот-вот уйдёт, проще вернуть сейчас, чем потом.</p>
        <div className="adm-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
          <Attention title="Зарегистрировались и ничего не делали" hint="Новые ученики без единого задания" list={idle} status="idle" when={s => `пришёл ${ago(s.created_at)}`} />
          <Attention title="Остывают" hint="Занимались, но пропали на 1–3 недели" list={cooling} status="cooling" when={s => ago(s.last_activity_at)} />
          <Attention title="Подписка скоро кончится" hint="Меньше 10 дней до конца оплаченного срока" list={expiring} status="paying" when={s => `до ${new Date(s.subscription_expires_at!).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}`} />
        </div>
      </section>

      <section className="adm-section">
        <h2>Работа сайта</h2>
        <p className="lead">Сколько всего сделано за всё время.</p>
        <div className="adm-grid">
          {[
            ['Тестов пройдено', stats?.attempts_total],
            ['Эссе проверено', stats?.writing_total],
            ['Speaking проверено', stats?.speaking_total],
            ['Запросов к AI сегодня', stats?.ai_today],
          ].map(([k, v]) => (
            <div key={k as string} className="card adm-kpi"><div className="k">{k}</div><div className="v" style={{ fontSize: 26 }}>{v ?? '—'}</div></div>
          ))}
        </div>
      </section>

      <FunnelPanel />
    </>
  )
}
