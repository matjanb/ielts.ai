'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

// Page change in the signed-in area. A click on a menu link first fills the
// screen with yellow answer-sheet bubbles that grow out from the spot you
// clicked; the next page is loaded underneath while they cover it, then they
// drain away the same way. Skipped inside timed tests, for new-tab clicks and
// for people who ask their system for reduced motion.
const CELL = 56
const COVER_MS = 520

type Phase = 'idle' | 'cover' | 'reveal'

export function DotWipe({ routeKey, enabled }: { routeKey: string; enabled: boolean }) {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>('idle')
  const [run, setRun] = useState(0)
  const [geo, setGeo] = useState({ cols: 0, rows: 0, ox: 0, oy: 0, max: 1 })
  const pending = useRef<string | null>(null)
  const enabledRef = useRef(enabled)
  useEffect(() => { enabledRef.current = enabled }, [enabled])

  // Catch link clicks before Next.js does, so the cover plays before the page changes.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!enabledRef.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as HTMLElement | null)?.closest('a')
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return
      const url = new URL(a.href, location.href)
      if (url.origin !== location.origin || url.pathname === location.pathname) return
      if (/^\/(api|auth)\b/.test(url.pathname)) return
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
      e.preventDefault(); e.stopPropagation()
      const cols = Math.ceil(innerWidth / CELL) + 1, rows = Math.ceil(innerHeight / CELL) + 1
      const ox = e.clientX / CELL, oy = e.clientY / CELL
      const max = Math.max(...[[0, 0], [cols, 0], [0, rows], [cols, rows]].map(([x, y]) => Math.hypot(x - ox, y - oy)))
      setGeo({ cols, rows, ox, oy, max })
      pending.current = url.pathname + url.search + url.hash
      router.prefetch(pending.current)
      setRun(r => r + 1); setPhase('cover')
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [router])

  // Screen covered: go to the next page. If it never arrives, uncover anyway.
  useEffect(() => {
    if (phase !== 'cover') return
    const go = setTimeout(() => { if (pending.current) router.push(pending.current) }, COVER_MS)
    const safety = setTimeout(() => setPhase('reveal'), 5000)
    return () => { clearTimeout(go); clearTimeout(safety) }
  }, [phase, router])

  // The new page is in place: drain the bubbles.
  const lastKey = useRef(routeKey)
  useEffect(() => {
    if (lastKey.current === routeKey) return
    lastKey.current = routeKey
    if (pending.current) {
      pending.current = null
      // Give the new page one frame to paint before uncovering it.
      requestAnimationFrame(() => setPhase('reveal'))
    }
  }, [routeKey])

  useEffect(() => {
    if (phase !== 'reveal') return
    const id = setTimeout(() => setPhase('idle'), 700)
    return () => clearTimeout(id)
  }, [phase])

  if (phase === 'idle') return null
  const { cols, rows, ox, oy, max } = geo
  return (
    <div key={run} aria-hidden="true" className={'dot-wipe ' + phase} style={{ gridTemplateColumns: `repeat(${cols}, ${CELL}px)`, gridAutoRows: `${CELL}px` }}>
      {Array.from({ length: cols * rows }, (_, i) => {
        const x = i % cols, y = (i / cols) | 0
        const t = Math.hypot(x + 0.5 - ox, y + 0.5 - oy) / max
        return <i key={i} style={{ ['--t' as string]: t.toFixed(3) }} />
      })}
    </div>
  )
}
