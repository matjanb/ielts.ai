export interface BandRow { skill: string; score: number; recorded_at: string }
export interface BandPoint { at: string; band: number }

const half = (n: number) => Math.round(n * 2) / 2
const time = (r: BandRow) => new Date(r.recorded_at).getTime()

/**
 * The student's bands now, the same for every page that shows them.
 * `overall` is the average of the latest band of each skill. Right after a full
 * mock it is the band the mock showed, until the next graded work.
 * `points` is that overall band after every graded work, oldest first: the last
 * point always equals `overall`.
 * `delta` is the change since the first score of the last `days` days.
 */
export function currentBands(rows: BandRow[], days = 30, now = Date.now()) {
  const oldest = rows.filter(r => r.score > 0)
    .sort((a, b) => time(a) - time(b) || a.skill.localeCompare(b.skill) || a.score - b.score)
  const since = now - days * 86400000

  const latest: Record<string, number> = {}
  const first: Record<string, number> = {}
  const points: BandPoint[] = []
  for (const r of oldest) {
    if (r.skill !== 'overall') {
      latest[r.skill] = half(r.score)
      if (time(r) >= since) first[r.skill] ??= half(r.score)
    }
    const bands = Object.values(latest)
    points.push({ at: r.recorded_at, band: r.skill === 'overall' ? half(r.score) : half(bands.reduce((a, b) => a + b, 0) / bands.length) })
  }
  const delta: Record<string, number> = {}
  for (const s of Object.keys(latest)) delta[s] = latest[s] - (first[s] ?? latest[s])

  return { latest, delta, overall: points.at(-1)?.band ?? 0, points }
}
