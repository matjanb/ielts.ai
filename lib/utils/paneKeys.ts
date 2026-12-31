import type { KeyboardEvent } from 'react'

/**
 * Arrow keys for the divider between two panes, so its width is not a
 * mouse-only setting. `value` is the left pane's share in percent.
 */
export function paneKeys(value: number, set: (next: number) => void, min = 25, max = 75) {
  return (e: KeyboardEvent) => {
    const next = e.key === 'ArrowLeft' ? value - 5
      : e.key === 'ArrowRight' ? value + 5
      : e.key === 'Home' ? min
      : e.key === 'End' ? max
      : null
    if (next === null) return
    e.preventDefault()
    set(Math.min(max, Math.max(min, next)))
  }
}
