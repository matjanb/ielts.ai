'use client'

import { useEffect } from 'react'
import { track } from '@/lib/analytics/track'
import type { FunnelEvent } from '@/lib/analytics/events'
import { splitLocale } from '@/lib/i18n/paths'
import { isNewView } from '@/lib/analytics/viewOnce'

/**
 * Counts a view of a page once: the same page shown again in another language
 * is the same view. The rule is in lib/analytics/viewOnce.
 */
export function trackView(event: FunnelEvent) {
  if (isNewView(event, splitLocale(window.location.pathname).path)) track(event)
}

// Fires a funnel view event once on mount. Lets server-rendered pages log a view
// without becoming client components themselves.
export function TrackView({ event }: { event: FunnelEvent }) {
  useEffect(() => { trackView(event) }, [event])
  return null
}
