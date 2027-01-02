'use client'

import { useEffect } from 'react'
import { track } from '@/lib/analytics/track'
import type { FunnelEvent } from '@/lib/analytics/events'
import { splitLocale } from '@/lib/i18n/paths'

// when each page was last counted, by event and page
const counted = new Map<string, number>()

/**
 * Counts a view of a page once. A visitor who reads Russian and opens / is moved
 * to /ru a moment later: that is the same page shown twice, and one view. So the
 * same event for the same page (whatever its language) is not sent again within
 * ten seconds.
 */
export function trackView(event: FunnelEvent) {
  const key = `${event} ${splitLocale(window.location.pathname).path}`
  const now = Date.now()
  if (now - (counted.get(key) ?? 0) < 10_000) return
  counted.set(key, now)
  track(event)
}

// Fires a funnel view event once on mount. Lets server-rendered pages log a view
// without becoming client components themselves.
export function TrackView({ event }: { event: FunnelEvent }) {
  useEffect(() => { trackView(event) }, [event])
  return null
}
