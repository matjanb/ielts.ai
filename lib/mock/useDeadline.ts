'use client'

import { useEffect, useRef, useState } from 'react'
import { secondsLeft } from './timing'

/** Seconds left of `total` counted from `startedAt`; calls onExpire once at zero. */
export function useDeadline(startedAt: number | null, total: number, onExpire: () => void): number {
  const [left, setLeft] = useState(total)
  const expire = useRef(onExpire)
  useEffect(() => { expire.current = onExpire })

  useEffect(() => {
    if (startedAt == null) return
    let fired = false
    const tick = () => {
      const s = secondsLeft(startedAt, total, Date.now())
      setLeft(s)
      if (s === 0 && !fired) { fired = true; expire.current() }
    }
    const first = setTimeout(tick, 0)
    const id = setInterval(tick, 500)
    return () => { clearTimeout(first); clearInterval(id) }
  }, [startedAt, total])

  return left
}
