export interface BandRow { skill: string; score: number; recorded_at: string }

const half = (n: number) => Math.round(n * 2) / 2

/**
 * The student's bands now, the same for every page that shows them.
 * `overall` is the average of the latest band of each skill. Right after a full
 * mock it is the band the mock showed, until the next graded work.
 * `delta` is the change since the first score of the last `days` days.
 */
export function currentBands(rows: BandRow[], days = 30, now = Date.now()) {
  const time = (r: BandRow) => new Date(r.recorded_at).getTime()
  const newest = rows.filter(r => r.score > 0).sort((a, b) => time(b) - time(a))
  const since = now - days * 86400000

  const latest: Record<string, number> = {}
  const first: Record<string, number> = {}
  for (const r of newest) {
    if (r.skill === 'overall') continue
    latest[r.skill] ??= half(r.score)
    if (time(r) >= since) first[r.skill] = half(r.score)
  }
  const delta: Record<string, number> = {}
  for (const s of Object.keys(latest)) delta[s] = latest[s] - (first[s] ?? latest[s])

  const bands = Object.values(latest)
  const overall = newest[0]?.skill === 'overall' ? half(newest[0].score)
    : bands.length ? half(bands.reduce((a, b) => a + b, 0) / bands.length) : 0
  return { latest, delta, overall }
}
