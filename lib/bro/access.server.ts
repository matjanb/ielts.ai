import { NextResponse } from 'next/server'
import { err, hasActiveSubscription, unavailable } from '@/lib/api/helpers'
import { createAdminClient } from '@/lib/supabase/admin'

// Calls are stored in ai_usage under "roast", the live voice coach's name there.
const FEATURE = 'roast'
const FREE_ROUNDS = 1
// Subscribers have no daily limit. This only stops scripts: a round takes minutes.
const MAX_STARTS_PER_10_MIN = 10

type BroAccess = { error: NextResponse } | { error: null; release: () => Promise<void> }

/**
 * Takes one round with Bro before any money is spent on it. The use is written
 * first and counted second, so parallel requests cannot share the free round.
 * Call `release()` if the call did not start.
 */
export async function takeBroRound(userId: string): Promise<BroAccess> {
  const admin = createAdminClient()

  let subscribed: boolean
  try {
    subscribed = await hasActiveSubscription(userId)
  } catch (e) {
    console.error('[takeBroRound]', e)
    return { error: unavailable() }
  }
  const { data: row, error } = await admin.from('ai_usage').insert({ user_id: userId, feature: FEATURE }).select('id').single()
  if (error || !row) {
    console.error('[takeBroRound]', error?.message)
    return { error: unavailable() }
  }
  const release = async () => {
    const { error: releaseError } = await admin.from('ai_usage').delete().eq('id', row.id)
    if (releaseError) console.error('[takeBroRound] release', releaseError.message)
  }

  let uses = admin.from('ai_usage').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('feature', FEATURE)
  if (subscribed) uses = uses.gte('created_at', new Date(Date.now() - 10 * 60_000).toISOString())
  const { count, error: countError } = await uses

  // The count includes the row written above, hence `>`.
  const denied = countError || count === null ? unavailable()
    : !subscribed && count > FREE_ROUNDS ? err('Subscription required.', 403)
    : subscribed && count > MAX_STARTS_PER_10_MIN ? err('Too many requests. Please slow down and try again in a moment.', 429)
    : null
  if (denied) {
    await release()
    return { error: denied }
  }
  return { error: null, release }
}
