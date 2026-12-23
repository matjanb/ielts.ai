'use client'

import { useEffect, useRef, useState } from 'react'

// Page change in the signed-in area: a wave of yellow answer-sheet bubbles
// sweeps across the screen, covers it for a moment and pops away, revealing
// the new page underneath. Skipped on first load, inside timed tests and for
// people who ask their system for reduced motion.
const SIZE = 72

export function DotWipe({ routeKey, enabled }: { routeKey: string; enabled: boolean }) {
  const first = useRef(true)
  const [run, setRun] = useState(0)
  const [grid, setGrid] = useState<[number, number]>([0, 0])

  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (!enabled || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the wave starts because the route changed
    setGrid([Math.ceil(innerWidth / SIZE) + 1, Math.ceil(innerHeight / SIZE) + 1])
    setRun(r => r + 1)
  }, [routeKey, enabled])

  useEffect(() => {
    if (!run) return
    const id = setTimeout(() => setRun(0), 1300)
    return () => clearTimeout(id)
  }, [run])

  if (!run) return null
  const [cols, rows] = grid
  return (
    <div key={run} aria-hidden="true" className="dot-wipe" style={{ gridTemplateColumns: `repeat(${cols}, ${SIZE}px)`, gridAutoRows: `${SIZE}px` }}>
      {Array.from({ length: cols * rows }, (_, i) => {
        const x = i % cols, y = (i / cols) | 0
        return <i key={i} style={{ animationDelay: `${(x + y * 0.6) * 18}ms` }} />
      })}
    </div>
  )
}
