import { firstName } from '@/lib/utils/firstName'
import { randomInt } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getApiUser, hasActiveSubscription, unavailable, err, guarded } from '@/lib/api/helpers'
import { reportError } from '@/lib/monitoring/report.server'
import { makeCode, cleanCode, resultFor, outcome, CODE_LENGTH, CODE_DAYS, MAX_OPEN, type Attempt } from '@/lib/games/challenge'

const random = () => randomInt(0, 2 ** 32) / 2 ** 32
const DAY = 86_400_000

// The new table is not in the generated database types.
const db = () => createAdminClient() as unknown as import('@supabase/supabase-js').SupabaseClient

interface Row { id: string; code: string; test_id: string; creator_id: string; opponent_id: string | null; created_at: string }

/** My last challenges with both scores. */
export const GET = guarded(async () => {
  const user = await getApiUser()
  if (!user) return err('Unauthorized', 401)
  const admin = db()

  const { data, error } = await admin.from('challenges').select('*')
    .or(`creator_id.eq.${user.id},opponent_id.eq.${user.id}`)
    .order('created_at', { ascending: false }).limit(20)
  if (error) { await reportError('challenge: list failed', error); return err('Could not load challenges.', 500) }
  const rows = (data ?? []) as Row[]
  if (!rows.length) return NextResponse.json({ challenges: [] })

  const testIds = [...new Set(rows.map(r => r.test_id))]
  const people = [...new Set(rows.flatMap(r => [r.creator_id, r.opponent_id]).filter((x): x is string => !!x))]
  const [tests, profiles, attempts] = await Promise.all([
    admin.from('tests').select('id, title, type').in('id', testIds),
    admin.from('profiles').select('id, full_name').in('id', people),
    admin.from('user_attempts').select('user_id, test_id, completed_at, total_score, band_score')
      .in('user_id', people).in('test_id', testIds).not('completed_at', 'is', null)
      .gte('completed_at', rows[rows.length - 1].created_at),
  ])
  const failed = tests.error ?? profiles.error ?? attempts.error
  if (failed) { await reportError('challenge: list failed', failed); return err('Could not load challenges.', 500) }

  const challenges = rows.map(r => {
    const test = tests.data?.find(t => t.id === r.test_id)
    const otherId = r.creator_id === user.id ? r.opponent_id : r.creator_id
    const mine = resultFor((attempts.data ?? []) as Attempt[], user.id, r.test_id, r.created_at)
    const theirs = otherId ? resultFor((attempts.data ?? []) as Attempt[], otherId, r.test_id, r.created_at) : null
    // Only the first name leaves the server.
    const name = firstName(profiles.data?.find(p => p.id === otherId)?.full_name)
    return {
      id: r.id, code: r.code, testId: r.test_id, title: test?.title ?? '', type: test?.type ?? 'reading',
      createdAt: r.created_at, joined: !!otherId, friend: name,
      mine, theirs: mine ? theirs : null, friendDone: !!theirs, outcome: outcome(mine, theirs),
    }
  })
  return NextResponse.json({ challenges })
})

/** The database failed: the student must hear "try again", never "no such code" or "Pro only". */
async function down(what: string, error: unknown) {
  await reportError(`challenge: ${what} failed`, error)
  return unavailable()
}

/**
 * Make a code. The test is a free one, so that any friend can open it; a
 * subscriber may say that the friend has Pro too (`friendPro`). When the
 * creator has taken every such test, no code is made until they agree to take
 * one of them again (`again`).
 */
export const POST = guarded(async (request: NextRequest) => {
  const user = await getApiUser()
  if (!user) return err('Unauthorized', 401)
  // `?? {}`: the body `null` is valid JSON.
  const { type, friendPro, again } = ((await request.json().catch(() => null)) ?? {}) as { type?: unknown; friendPro?: unknown; again?: unknown }
  if (type !== 'reading' && type !== 'listening') return err('bad_type', 400)
  const admin = db()

  let anyTest = false
  try {
    anyTest = friendPro === true && await hasActiveSubscription(user.id)
  } catch (e) {
    return down('subscription', e)
  }
  let query = admin.from('tests').select('id').eq('type', type)
  if (!anyTest) query = query.eq('is_free', true)
  const [{ data: tests, error: testsError }, { data: taken, error: takenError }] = await Promise.all([
    query,
    admin.from('user_attempts').select('test_id').eq('user_id', user.id).not('completed_at', 'is', null),
  ])
  if (testsError || takenError) return down('choosing a test', testsError ?? takenError)
  if (!tests?.length) return err('no_test', 404)
  const done = new Set((taken ?? []).map(a => a.test_id))
  const fresh = tests.filter(t => !done.has(t.id))
  if (!fresh.length && again !== true) return err('all_taken', 409)
  const pool = fresh.length ? fresh : tests
  const test = pool[randomInt(pool.length)]

  // A clash of two random codes is one in hundreds of millions; try again then.
  for (let i = 0; i < 3; i++) {
    const { data, error } = await admin.from('challenges')
      .insert({ code: makeCode(random), test_id: test.id, creator_id: user.id }).select('id, code').single()
    if (data) {
      // Written first and counted second, so requests sent at once cannot all pass the limit.
      const { count, error: countError } = await admin.from('challenges').select('id', { count: 'exact', head: true })
        .eq('creator_id', user.id).gte('created_at', new Date(Date.now() - DAY).toISOString())
      if (countError || (count ?? 0) > MAX_OPEN) {
        await admin.from('challenges').delete().eq('id', data.id)
        if (!countError) return err('limit', 429)
        await reportError('challenge: count failed', countError)
        return err('Could not create a code.', 503)
      }
      return NextResponse.json({ code: data.code })
    }
    if (error?.code !== '23505') { await reportError('challenge: create failed', error); break }
  }
  return err('Could not create a code.', 500)
})

/** Enter a friend's code. One friend per code. */
export const PUT = guarded(async (request: NextRequest) => {
  const user = await getApiUser()
  if (!user) return err('Unauthorized', 401)
  const body = ((await request.json().catch(() => null)) ?? {}) as { code?: string }
  const code = cleanCode(String(body.code ?? ''))
  if (code.length !== CODE_LENGTH) return err('not_found', 404)
  const admin = db()

  const { data, error: findError } = await admin.from('challenges').select('*').eq('code', code).maybeSingle()
  if (findError) return down('finding a code', findError)
  const row = data as Row | null
  if (!row) return err('not_found', 404)
  if (row.creator_id === user.id) return err('own', 409)
  if (row.opponent_id === user.id) return NextResponse.json({ ok: true })
  if (row.opponent_id) return err('taken', 409)
  if (Date.now() - Date.parse(row.created_at) > CODE_DAYS * DAY) return err('not_found', 404)

  const { data: test, error: testError } = await admin.from('tests').select('is_free').eq('id', row.test_id).maybeSingle()
  if (testError) return down('reading the test', testError)
  try {
    if (!test?.is_free && !(await hasActiveSubscription(user.id))) return err('pro_test', 403)
  } catch (e) {
    return down('subscription', e)
  }

  // Only the first of two friends typing the same code at once gets the place.
  const { data: taken, error } = await admin.from('challenges')
    .update({ opponent_id: user.id }).eq('id', row.id).is('opponent_id', null).select('id')
  if (error) { await reportError('challenge: join failed', error); return err('Could not join.', 500) }
  if (!taken?.length) return err('taken', 409)
  return NextResponse.json({ ok: true })
})
