import { NextRequest, NextResponse } from 'next/server'
import { getApiUser, err, guarded } from '@/lib/api/helpers'
import { createAdminClient } from '@/lib/supabase/admin'
import { sendUpsell } from '@/lib/agent/upsell.server'
import { writingSectionBand } from '@/lib/mock/timing'

export const runtime = 'nodejs'

const FULL_MOCK = ['listening', 'reading', 'writing', 'speaking'] as const
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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
  if (error) throw error
  return true
}

/**
 * The Writing band, from the grades that the server itself gave. The browser only
 * says which essays they are, or that a text was too short to grade (band 0 or 1).
 * Null when that does not add up.
 */
async function writingBand(admin: Admin, userId: string, essays: unknown): Promise<number | null> {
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

  let body: { mockId?: string; overall?: number; skills?: string[]; essays?: unknown }
  try { body = await request.json() } catch { return err('Invalid request body', 400) }

  const { mockId, overall, skills, essays } = body
  if (overall !== undefined && (typeof overall !== 'number' || !Number.isFinite(overall) || overall < 0 || overall > 9)) {
    return err('overall must be a band between 0 and 9', 400)
  }
  // Old clients could fall back to a non-uuid mock id — nothing to dedup on,
  // so skip persisting rather than risk duplicate rows.
  if (typeof mockId !== 'string' || !UUID_RE.test(mockId)) {
    return NextResponse.json({ persisted: false, reason: 'no valid mock id' })
  }

  const admin = createAdminClient()
  const full = Array.isArray(skills) && FULL_MOCK.every(s => skills.includes(s))
  try {
    // Writing first: the newest row of a finished mock must be its overall band.
    if (essays !== undefined) {
      const band = await writingBand(admin, user.id, essays)
      if (band != null) await record(admin, user.id, 'writing', band, mockId)
      else console.error('[mock/overall] essays do not match', mockId)
    }
    if (overall === undefined) return NextResponse.json({ persisted: false, reason: 'not finished' })
    if (!full) return NextResponse.json({ persisted: false, reason: 'partial mock' })
    if (!(await record(admin, user.id, 'overall', Math.round(overall * 2) / 2, mockId))) {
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
      band: (Math.round(overall * 2) / 2).toFixed(1),
    })
  } catch (e) {
    console.error('[mock/overall] upsell:', e)
  }

  return NextResponse.json({ persisted: true })
})
