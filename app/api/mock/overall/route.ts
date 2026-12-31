import { UUID_RE } from '@/lib/utils/uuid'
import { NextRequest, NextResponse } from 'next/server'
import { getApiUser, err, guarded } from '@/lib/api/helpers'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendUpsell } from '@/lib/agent/upsell.server'
import { writingSectionBand } from '@/lib/mock/timing'

export const runtime = 'nodejs'

const DAY_MS = 86_400_000
// A mock can be paused and finished later, but not a month later.
const MAX_MOCK_DAYS = 30
const FULL_MOCK = ['listening', 'reading', 'writing', 'speaking'] as const

/**
 * Records the bands of a mock into band_score_history: one Writing band for both
 * tasks as soon as that section is over, and the overall of a completed FULL mock.
 * Server-side because the old client-side insert was (a) duplicated on a
 * refresh of the results screen, and (b) written for partial mocks too, where
 * an average over 1-2 sections isn't an IELTS overall. Dedup key:
 * source_id = the mock's client-generated uuid.
 */
type Admin = ReturnType<typeof createAdminClient>
type Skill = 'writing' | 'overall'

/** One row per skill and mock. Returns false when it is there already. */
async function record(admin: Admin, userId: string, skill: Skill, score: number, mockId: string): Promise<boolean> {
  const { data: existing, error: readErr } = await admin
    .from('band_score_history')
    .select('id')
    .eq('user_id', userId)
    .eq('skill', skill)
    .eq('source_id', mockId)
    .limit(1)
  if (readErr) throw readErr
  if (existing.length) return false
  const { error } = await admin.from('band_score_history').insert({
    user_id: userId, skill, score, source: 'mock_test', source_id: mockId,
  })
  // Two tabs at once: the unique index (migration 056) kept the first row.
  if (error?.code === '23505') return false
  if (error) throw error
  return true
}

const TABLE = { listening: 'user_attempts', reading: 'user_attempts', speaking: 'speaking_submissions' } as const

/**
 * True when the server itself gave this band to this student since the mock began.
 * 0 and 1 need no proof: a silent Speaking is never sent to the examiner.
 */
async function earned(admin: Admin, userId: string, skill: keyof typeof TABLE, band: number, since: string, testId: unknown): Promise<boolean> {
  if (band === 0 || band === 1) return true
  if (skill === 'speaking') {
    const { data, error } = await admin.from('speaking_submissions').select('id')
      .eq('user_id', userId).eq('band_score', band).gte('created_at', since).limit(1)
    if (error) throw error
    return data.length > 0
  }
  if (typeof testId !== 'string' || !UUID_RE.test(testId)) return false
  // Asked apart: the attempts have no foreign key to the tests.
  const { data: test, error: testErr } = await admin.from('tests').select('type').eq('id', testId).maybeSingle()
  if (testErr) throw testErr
  if (test?.type !== skill) return false
  const { data, error } = await admin.from('user_attempts').select('id')
    .eq('user_id', userId).eq('test_id', testId).eq('band_score', band).gte('completed_at', since).limit(1)
  if (error) throw error
  return data.length > 0
}

/**
 * The Writing band, from the grades that the server itself gave. The browser only
 * says which essays they are, or that a text was too short to grade (band 0 or 1).
 * Null when that does not add up.
 */
async function writingBand(admin: Admin, userId: string, essays: unknown, since: string): Promise<number | null> {
  const given = essays as Record<string, unknown> | null | undefined
  const bands: number[] = []
  for (const task of ['1', '2'] as const) {
    const ref = given?.[task]
    if (ref === 0 || ref === 1) { bands.push(ref); continue }
    if (typeof ref !== 'string' || !UUID_RE.test(ref)) return null
    const { data, error } = await admin
      .from('writing_submissions')
      .select('band_score')
      .eq('id', ref)
      .eq('user_id', userId)
      .eq('task_type', task)
      .gte('created_at', since)
      .maybeSingle()
    if (error) throw error
    if (data?.band_score == null) return null
    bands.push(Number(data.band_score))
  }
  return writingSectionBand(bands[0], bands[1])
}

export const POST = guarded(async (request: NextRequest) => {
  const user = await getApiUser()
  if (!user) return err('Unauthorized', 401)

  let body: { mockId?: string; startedAt?: string; bands?: Record<string, unknown>; tests?: Record<string, unknown>; skills?: string[]; essays?: unknown } | null
  try { body = await request.json() } catch { return err('Invalid request body', 400) }

  const { mockId, startedAt, bands, tests, skills, essays } = body ?? {}
  // A day of slack: the start was read from the student's own clock.
  const started = typeof startedAt === 'string' ? Date.parse(startedAt) : NaN
  const since = new Date(Math.max(Number.isNaN(started) ? 0 : started - DAY_MS, Date.now() - MAX_MOCK_DAYS * DAY_MS)).toISOString()
  // Old clients could fall back to a non-uuid mock id — nothing to dedup on,
  // so skip persisting rather than risk duplicate rows.
  if (typeof mockId !== 'string' || !UUID_RE.test(mockId)) {
    return NextResponse.json({ persisted: false, reason: 'no valid mock id' })
  }

  const admin = createAdminClient()
  let overall: number
  const full = Array.isArray(skills) && FULL_MOCK.every(s => skills.includes(s))
  try {
    // Writing first: the newest row of a finished mock must be its overall band.
    let writing: number | null = null
    if (essays !== undefined) {
      const band = writing = await writingBand(admin, user.id, essays, since)
      if (band != null) await record(admin, user.id, 'writing', band, mockId)
      else console.error('[mock/overall] essays do not match', mockId)
    }
    // A page opened before 1 January 2027 sends its own overall instead of the bands:
    // refused, so that it keeps the mock until the page is opened again.
    if (bands === undefined && typeof (body as { overall?: unknown } | null)?.overall === 'number') return err('Open the page again', 409)
    if (bands === undefined) return NextResponse.json({ persisted: false, reason: 'not finished' })
    if (!full) return NextResponse.json({ persisted: false, reason: 'partial mock' })
    // The overall is counted here, from bands the server gave: a number sent by the
    // browser would let anybody write themselves a 9.
    let sum = writing ?? 0
    let proved = writing != null && !Number.isNaN(started)
    for (const skill of ['listening', 'reading', 'speaking'] as const) {
      const band = bands?.[skill]
      if (!proved || typeof band !== 'number') { proved = false; break }
      proved = await earned(admin, user.id, skill, band, since, tests?.[skill])
      sum += band
    }
    if (!proved) {
      console.error('[mock/overall] bands do not match', mockId)
      return err('Bands not found', 409)
    }
    overall = Math.round((sum / FULL_MOCK.length) * 2) / 2
    if (!(await record(admin, user.id, 'overall', overall, mockId))) {
      return NextResponse.json({ persisted: false, reason: 'already recorded' })
    }
  } catch (e) {
    console.error('[mock/overall]', e)
    return err('Failed to record the bands', 500)
  }

  // Full mock just finished — the highest-intent moment a free user has.
  // sendUpsell no-ops for subscribers/unlinked/cooldown; never blocks the result.
  try {
    await sendUpsell(admin, {
      userId: user.id,
      kind: 'mock',
      band: overall.toFixed(1),
    })
  } catch (e) {
    console.error('[mock/overall] upsell:', e)
  }

  return NextResponse.json({ persisted: true })
})
