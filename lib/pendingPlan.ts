import { PLANS } from './pricing'

// The period a guest picked on the pricing page. It waits in this browser while
// they sign up and answer the first questions; the dashboard layout then takes
// it once and opens /subscription on that period.

const KEY = 'ielts-plan'
const DAY_MS = 24 * 60 * 60 * 1000

/** Remember the picked period; null forgets it. */
export function savePendingPlan(plan: string | null) {
  try {
    if (plan) localStorage.setItem(KEY, JSON.stringify({ plan, at: Date.now() }))
    else localStorage.removeItem(KEY)
  } catch { /* storage unavailable: they pick again on /subscription */ }
}

/** Returns the period picked within the last day and forgets it. */
export function takePendingPlan(): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    localStorage.removeItem(KEY)
    const fresh = typeof saved?.at === 'number' && Date.now() - saved.at < DAY_MS
    return fresh && PLANS.some(p => p.id === saved.plan) ? saved.plan : null
  } catch {
    return null
  }
}
