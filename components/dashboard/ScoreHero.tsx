'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useLanguage } from '@/lib/i18n/LanguageContext'

// Top of the overview: your band now and your goal, drawn as live dot boards
// (the same answer-sheet bubbles as the logo), and one "Start here" button.
const COLS = 25, ROWS = 13

function sample(text: string): boolean[] {
  const c = document.createElement('canvas'); c.width = COLS; c.height = ROWS
  const x = c.getContext('2d')
  if (!x) return Array(COLS * ROWS).fill(false)
  const family = getComputedStyle(document.body).fontFamily
  x.fillStyle = '#000'; x.fillRect(0, 0, COLS, ROWS); x.fillStyle = '#fff'
  let fs = ROWS * 1.12
  x.font = `800 ${fs}px ${family}`
  const w = x.measureText(text).width
  if (w > COLS * 0.94) { fs *= (COLS * 0.94) / w; x.font = `800 ${fs}px ${family}` }
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, COLS / 2, ROWS / 2 + fs * 0.05)
  const d = x.getImageData(0, 0, COLS, ROWS).data
  return Array.from({ length: COLS * ROWS }, (_, i) => d[i * 4] > 118)
}

export function Board({ text, label, dim }: { text: string; label: string; dim?: boolean }) {
  const [mask, setMask] = useState<boolean[] | null>(null)
  useEffect(() => {
    let live = true
    const run = () => { if (live) setMask(sample(text)) }
    if (document.fonts?.ready) document.fonts.ready.then(run); else run()
    return () => { live = false }
  }, [text])
  return (
    <figure style={{ margin: 0, flex: '1 1 0', minWidth: 0, maxWidth: 330 }}>
      <svg className="sb" viewBox={`0 0 ${COLS * 10} ${ROWS * 10}`} role="img" aria-label={label ? `${label} ${text}` : text} style={{ width: '100%', height: 'auto', maxHeight: 170, display: 'block' }}>
        {Array.from({ length: COLS * ROWS }, (_, i) => {
          const on = !!mask?.[i], x = i % COLS, y = (i / COLS) | 0
          return <circle key={i} className={on ? 'on' : undefined} cx={x * 10 + 5} cy={y * 10 + 5} r={4.2}
            fill={on ? (dim ? '#8a7400' : 'var(--yellow)') : 'var(--bg-soft)'}
            style={{ ['--x' as string]: x, ['--r' as string]: (x * 7 + y * 13) % 17 }} />
        })}
      </svg>
      {label && <figcaption style={{ marginTop: 10, fontSize: 13, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--text-3)' }}>{label}</figcaption>}
    </figure>
  )
}

export function ScoreHero({ current, target, startHref, startLabel }: { current: number | null; target: number; startHref: string; startLabel: string }) {
  const { t } = useLanguage()
  return (
    <section className="card score-hero" style={{ padding: 'clamp(20px, 4vw, 36px)', marginBottom: 16, overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'clamp(12px, 3vw, 40px)' }}>
        <Board text={current != null ? current.toFixed(1) : '–'} label={t('dash.heroNow')} dim />
        <svg width="44" height="20" viewBox="0 0 44 20" aria-hidden="true" style={{ flexShrink: 0, marginBottom: 28 }}>
          {[0, 1, 2].map(i => <circle key={i} className="sb-arrow" cx={6 + i * 12} cy={10} r={4} fill="var(--yellow)" style={{ animationDelay: `${i * 0.18}s` }} />)}
        </svg>
        <Board text={target.toFixed(1)} label={t('dash.heroGoal')} />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--border)' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--text)' }}>{t('dash.startHere')}</div>
          <div style={{ fontSize: 14, color: 'var(--text-2)', marginTop: 2 }}>{startLabel}</div>
        </div>
        <Link href={startHref} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 48, padding: '0 26px', borderRadius: 999, background: 'var(--yellow)', color: '#111', fontWeight: 700, fontSize: 15 }}>
          {t('dash.startBtn')} →
        </Link>
      </div>
    </section>
  )
}
