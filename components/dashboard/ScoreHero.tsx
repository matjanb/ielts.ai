'use client'

import { useEffect, useId, useRef } from 'react'
import Link from 'next/link'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { DIGIT_H, dotText } from '@/lib/dotDigits'

// Top of the overview: your band now and your goal, drawn as live dot boards
// (the same answer-sheet bubbles as the logo), and one "Start here" button.
const ROWS = DIGIT_H + 4, PAD_X = 2

function layout(text: string, minCols: number) {
  const { width, dots } = dotText(text)
  const cols = Math.max(width + PAD_X * 2, minCols)
  const left = Math.floor((cols - width) / 2), top = (ROWS - DIGIT_H) / 2
  return { cols, on: new Set(dots.map(([x, y]) => (top + y) * cols + left + x)) }
}

export function Board({ text, label, dim, minCols = 26 }: { text: string; label: string; dim?: boolean; minCols?: number }) {
  const { cols, on } = layout(text, minCols)
  const svg = useRef<SVGSVGElement>(null)
  const frame = useRef(0)
  const gid = useId().replace(/:/g, '')

  // Hover: the bubbles under the cursor swell, like a ripple through the board.
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const el = svg.current; if (!el) return
    const r = el.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * cols, py = ((e.clientY - r.top) / r.height) * ROWS
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      el.querySelectorAll<SVGCircleElement>('circle').forEach((c, i) => {
        const d = Math.hypot((i % cols) + 0.5 - px, ((i / cols) | 0) + 0.5 - py)
        const k = Math.max(0, 1 - d / 4.5)
        c.style.setProperty('--h', (1 + k * (c.classList.contains('on') ? 0.32 : 0.22)).toFixed(3))
        c.style.setProperty('--lift', (-k * 2.2).toFixed(2) + 'px')
      })
    })
  }
  const onLeave = () => {
    cancelAnimationFrame(frame.current)
    svg.current?.querySelectorAll<SVGCircleElement>('circle').forEach(c => { c.style.removeProperty('--h'); c.style.removeProperty('--lift') })
  }
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  return (
    <figure style={{ margin: 0, flex: '1 1 0', minWidth: 0, maxWidth: 340 }}>
      <svg ref={svg} className={'sb' + (dim ? ' dim' : '')} viewBox={`0 0 ${cols * 10} ${ROWS * 10}`} role="img" aria-label={label ? `${label} ${text}` : text}
        onPointerMove={onMove} onPointerLeave={onLeave}
        style={{ width: '100%', height: 'auto', maxHeight: 210, display: 'block', overflow: 'visible', cursor: 'default' }}>
        <defs>
          <radialGradient id={gid + "l"} cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor="var(--dot-hi)" /><stop offset=".35" stopColor="var(--dot)" /><stop offset="1" stopColor="var(--dot-lo)" />
          </radialGradient>
          <radialGradient id={gid + "d"} cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor="var(--dot-hi)" /><stop offset=".35" stopColor="var(--dot)" /><stop offset="1" stopColor="var(--dot-lo)" />
          </radialGradient>
        </defs>
        {Array.from({ length: cols * ROWS }, (_, i) => {
          const lit = on.has(i), x = i % cols, y = (i / cols) | 0
          return <circle key={i} className={lit ? 'on' : undefined} cx={x * 10 + 5} cy={y * 10 + 5} r={4.1}
            fill={lit ? `url(#${gid}${dim ? 'd' : 'l'})` : 'var(--bg-soft)'}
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
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'center', gap: 'clamp(12px, 3vw, 40px)' }}>
        <Board text={current != null ? current.toFixed(1) : '–'} label={t('dash.heroNow')} dim minCols={30} />
        <svg width="44" height="20" viewBox="0 0 44 20" aria-hidden="true" style={{ flexShrink: 0, alignSelf: 'center', marginBottom: 28 }}>
          {[0, 1, 2].map(i => <circle key={i} className="sb-arrow" cx={6 + i * 12} cy={10} r={4} fill="var(--accent)" style={{ animationDelay: `${i * 0.18}s` }} />)}
        </svg>
        <Board text={target.toFixed(1)} label={t('dash.heroGoal')} minCols={30} />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--border)' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 17, fontWeight: 700, color: 'var(--text)' }}>{t('dash.startHere')}</div>
          <div style={{ fontSize: 14, color: 'var(--text-2)', marginTop: 2 }}>{startLabel}</div>
        </div>
        <Link href={startHref} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 48, padding: '0 26px', borderRadius: 'var(--radius)', background: 'var(--accent)', color: 'var(--accent-fg)', fontWeight: 700, fontSize: 15 }}>
          {t('dash.startBtn')} →
        </Link>
      </div>
    </section>
  )
}
