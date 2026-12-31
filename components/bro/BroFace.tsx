'use client'

import { useEffect, useRef } from 'react'
import type { BroMood } from '@/lib/bro/game'
import './bro.css'

const STAR = 'M0-15l4.4 9.2 10.1 1.3-7.4 7 1.9 10L0 7.6l-9 4.9 1.9-10-7.4-7 10.1-1.3z'

const Eye = ({ x, look = 0 }: { x: number; look?: number }) => (
  <g transform={`translate(${x} 128)`}><g className="bro-blink"><circle className="bro-white" r="15"/><circle className="bro-ink" cy={look} r="7.5"/></g></g>
)

const FACE: Record<BroMood, React.ReactNode> = {
  calm: <><Eye x={84}/><Eye x={136}/><path className="bro-brow" d="M69 105h27M124 105h27"/></>,
  proud: <><path className="bro-star" transform="translate(84 128)" d={STAR}/><path className="bro-star" transform="translate(136 128)" d={STAR}/><path className="bro-brow" d="M70 102q13-8 26 0M124 102q13-8 26 0"/></>,
  angry: <><Eye x={84}/><Eye x={136}/><path className="bro-brow" d="M66 106l33 14M154 106l-33 14"/></>,
  laughing: <><path className="bro-brow" d="M71 131q13-17 26 0M123 131q13-17 26 0"/><path className="bro-tear" d="M62 134q-7 10 0 14q7-4 0-14zM158 134q-7 10 0 14q7-4 0-14z"/></>,
  sad: <><Eye x={84} look={5}/><Eye x={136} look={5}/><path className="bro-brow" d="M69 111l25-10M151 111l-25-10"/><path className="bro-tear" d="M153 142q-7 10 0 14q7-4 0-14z"/></>,
}

/** Bro himself: a camp tent with a face. The campfire on top flares up when he is angry. */
export function BroFace({ mood, size, level, busy = false }: { mood: BroMood; size: number; level?: () => number; busy?: boolean }) {
  const mouthRef = useRef<SVGEllipseElement>(null)

  useEffect(() => {
    if (!level) return
    // The CSS rule for less motion cannot stop a movement driven from here.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    let smooth = 0
    const tick = () => {
      smooth += (level() - smooth) * 0.4
      mouthRef.current?.setAttribute('ry', (3 + smooth * 14).toFixed(1))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [level])

  return (
    <svg className={`bro bro-${mood}${busy ? ' bro-busy' : ''}`} width={size} height={size} viewBox="0 0 220 220" aria-hidden="true">
      <ellipse className="bro-shadow" cx="110" cy="205" rx="92" ry="8"/>
      <g className="bro-body">
        <g className="bro-fire">
          <path className="bro-flame-out" d="M110 0c4 17 27 25 27 47 0 16-12 26-27 26S83 63 83 47c0-11 6-17 11-24 1 7 4 11 8 13 1-14 0-25 8-36z"/>
          <path className="bro-flame-in" d="M111 30c2 9 13 13 13 23 0 9-6 14-14 14s-13-5-13-13c0-7 4-11 7-15 1 3 2 5 4 6 1-6 0-10 3-15z"/>
        </g>
        <path className="bro-rope" d="M36 184l-20 18M184 184l20 18"/>
        <path className="bro-tent" d="M96 58q14-17 28 0l74 122q11 20-12 20H34q-23 0-12-20z"/>
        {FACE[mood]}
        <ellipse ref={mouthRef} className="bro-ink" cx="110" cy="168" rx="15" ry="3"/>
      </g>
    </svg>
  )
}
