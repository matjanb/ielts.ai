// Client wrapper for the streak endpoint, which both computes the streak and
// maintains freezes server-side. Shared by the dashboard and progress page.

export interface StreakInfo {
  current: number
  best: number
  todayDone: boolean
  freezes: number
  dailyMinutes: number
  dailyGoal: number
  /** The last seven days, today last: 1 studied, 2 saved by a freeze, 0 missed. */
  week?: number[]
}

/** Throws when the streak cannot be read: a zero would tell the student that it is lost. */
export async function getStreakInfo(): Promise<StreakInfo> {
  // The server counts streak days in the user's local calendar, not UTC.
  const res = await fetch('/api/streak', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tzOffset: new Date().getTimezoneOffset() }),
  })
  if (!res.ok) throw new Error(`streak ${res.status}`)
  return res.json()
}
