'use client'

// The plan cards and the comparison table. Prices and discounts come from
// lib/pricing.ts; what is free comes from lib/api/helpers.ts,
// lib/bro/access.server.ts and tests.is_free. Change the texts when those change.

import { useState } from 'react'
import Link from 'next/link'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { PLANS } from '@/lib/pricing'
import { savePendingPlan } from '@/lib/pendingPlan'
import './plans.css'

const money = (n: number) => '$' + n.toFixed(2)
const FREE = ['free1', 'free2', 'free3', 'free4']
const PRO = ['pro1', 'pro2', 'pro3', 'pro4', 'pro5']
// true/false: a tick or a dash; a string: a key with the amount
const ROWS: [string, string | boolean, string | boolean][] = [
  ['mock', 'one', 'unlimited'],
  ['reading', 'first3', 'all'],
  ['listening', 'first3', 'all'],
  ['marking', 'inMock', 'every'],
  ['bro', 'oneRound', 'unlimited'],
  ['mistakes', true, true],
  ['progress', true, true],
  ['practice', false, true],
  ['vocab', false, true],
  ['plan', false, true],
  ['strategy', false, true],
]

const Tick = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>

export function PlanCards({ freeHref, proHref, onPro, initial = '3mo' }: {
  freeHref: string
  /** Where the paid button leads; `onPro` opens the checkout instead. */
  proHref?: string
  onPro?: (planId: string) => void
  initial?: string
}) {
  const { t } = useLanguage()
  const [id, setId] = useState(initial)
  const plan = PLANS.find(p => p.id === id) ?? PLANS[0]
  const move = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = (PLANS.indexOf(plan) + step + PLANS.length) % PLANS.length
    setId(PLANS[next].id)
    ;(e.currentTarget.children[next] as HTMLElement).focus()
  }

  return (
    <div className="pp">
      <div className="pp-tabs" role="radiogroup" aria-label={t('plans.period')} onKeyDown={move}>
        {PLANS.map(p => (
          <button key={p.id} type="button" role="radio" aria-checked={p.id === plan.id} tabIndex={p.id === plan.id ? 0 : -1} onClick={() => setId(p.id)}>
            {t(`pricing.${p.nameKey}`)}
            {p.discountPct > 0 && <small>{t('plans.save', { pct: String(p.discountPct) })}</small>}
          </button>
        ))}
      </div>
      <div className="pp-cards">
        <div className="pp-card">
          <div className="pp-head"><h2>{t('plans.free')}</h2></div>
          <div className="pp-price"><b>$0</b></div>
          <p className="pp-bill">{t('plans.freeSub')}</p>
          <ul className="pp-list">{FREE.map(k => <li key={k}><Tick />{t(`plans.${k}`)}</li>)}</ul>
          <Link className="pp-btn" href={freeHref} onClick={() => savePendingPlan(null)}>{t('plans.freeBtn')}</Link>
        </div>
        <div className="pp-card pro">
          <div className="pp-head">
            <h2>Pro</h2>
            {(plan.popular || plan.best) && <span className="pp-tag">{t(plan.popular ? 'pricing.popular' : 'pricing.bestValue')}</span>}
          </div>
          <div className="pp-price" aria-live="polite"><b>{money(plan.price / plan.months)}</b> {t('plans.perMonth')}</div>
          <p className="pp-bill">{t(`plans.bill${plan.months}`, { price: money(plan.price) })} {t('plans.cancel')}</p>
          <ul className="pp-list">
            <li className="all"><Tick />{t('plans.proAll')}</li>
            {PRO.map(k => <li key={k}><Tick />{t(`plans.${k}`)}</li>)}
          </ul>
          {onPro
            ? <button type="button" className="pp-btn" onClick={() => onPro(plan.id)}>{t('plans.proBtn')}</button>
            : <Link className="pp-btn" href={proHref === '/subscription' ? `/subscription?plan=${plan.id}` : proHref ?? '/signup'} onClick={() => savePendingPlan(proHref === '/subscription' ? null : plan.id)}>{t('plans.proBtn')}</Link>}
        </div>
      </div>
      <p className="pp-note">{t('plans.note')}</p>
    </div>
  )
}

export function PlanTable() {
  const { t } = useLanguage()
  const cell = (v: string | boolean) => typeof v === 'string' ? t(`plans.v.${v}`)
    : v ? <span role="img" aria-label={t('plans.v.yes')}><Tick /></span>
    : <span role="img" aria-label={t('plans.v.no')}>—</span>
  return (
    <div className="pp pp-box">
      <table className="pp-table">
        <colgroup><col /><col className="v" /><col className="v" /></colgroup>
        <thead><tr><th scope="col">{t('plans.what')}</th><th scope="col">{t('plans.free')}</th><th scope="col"><span className="pp-tag">Pro</span></th></tr></thead>
        <tbody>{ROWS.map(([k, free, pro]) => (
          <tr key={k}><th scope="row">{t(`plans.r.${k}`)}<small>{t(`plans.r.${k}Sub`)}</small></th><td>{cell(free)}</td><td>{cell(pro)}</td></tr>
        ))}</tbody>
      </table>
    </div>
  )
}
