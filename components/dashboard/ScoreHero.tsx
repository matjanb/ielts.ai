'use client'

import { useEffect, useId, useRef } from 'react'
import Link from 'next/link'
import { useLanguage } from '@/lib/i18n/LanguageContext'

// Top of the overview: your band now and your goal, drawn as live dot boards
// (the same answer-sheet bubbles as the logo), and one "Start here" button.
// A hand-drawn 5×7 dot font, like a stadium scoreboard, so every digit is
// even and sharp at any size (sampling a real font at this size looks ragged).
const GLYPHS: Record<string, string[]> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '.': ['0', '0', '0', '0', '0', '0', '1'],
  '–': ['000', '000', '000', '111', '000', '000', '000'],
}
// Every font pixel is drawn as a 2×2 block of bubbles, so digits read bold and solid.
const K = 2, ROWS = 7 * K + 4, PAD_X = 2

function layout(text: string, minCols: number) {
  const glyphs = [...text].map(ch => GLYPHS[ch] ?? GLYPHS['–'])
  const inner = (glyphs.reduce((w, g) => w + g[0].length, 0) + Math.max(0, glyphs.length - 1)) * K
  const cols = Math.max(inner + PAD_X * 2, minCols)
  const on = new Set<number>()
  let cx = Math.floor((cols - inner) / 2)
  const top = Math.floor((ROWS - 7 * K) / 2)
  for (const g of glyphs) {
    g.forEach((row, y) => [...row].forEach((c, x) => {
      if (c !== '1') return
      for (let dy = 0; dy < K; dy++) for (let dx = 0; dx < K; dx++) on.add((top + y * K + dy) * cols + cx + x * K + dx)
    }))
    cx += (g[0].length + 1) * K
  }
  return { cols, on }
}

export function Board({ text, label, dim, minCols = 22 }: { text: string; label: string; dim?: boolean; minCols?: number }) {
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
            <stop offset="0" stopColor="#fff4a8" /><stop offset=".35" stopColor="#ffd400" /><stop offset="1" stopColor="#d9ad00" />
          </radialGradient>
          <radialGradient id={gid + "d"} cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor="#fff4a8" /><stop offset=".35" stopColor="#ffd400" /><stop offset="1" stopColor="#d9ad00" />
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
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'clamp(12px, 3vw, 40px)' }}>
        <Board text={current != null ? current.toFixed(1) : '–'} label={t('dash.heroNow')} dim minCols={30} />
        <svg width="44" height="20" viewBox="0 0 44 20" aria-hidden="true" style={{ flexShrink: 0, marginBottom: 28 }}>
          {[0, 1, 2].map(i => <circle key={i} className="sb-arrow" cx={6 + i * 12} cy={10} r={4} fill="var(--yellow)" style={{ animationDelay: `${i * 0.18}s` }} />)}
        </svg>
        <Board text={target.toFixed(1)} label={t('dash.heroGoal')} minCols={30} />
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
