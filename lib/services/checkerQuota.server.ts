import 'server-only'
import type { createAdminClient } from '@/lib/supabase/admin'

// Free essay-checker quota, one counter row per (key, day).
//
// Signed-in checks used to be counted in ai_usage, whose list of allowed
// features has no 'checker': every insert was rejected, the count stayed at 0
// and the limit never worked. This table takes any key.

export interface Claim {
  status: 'ok' | 'limit' | 'unavailable'
  /** Give the check back when grading failed. */
  release: () => Promise<void>
}

const noop = async () => {}

/**
 * Take one check. Compare-and-swap: the update only lands if nobody changed the
 * counter in between, so parallel requests cannot share one check. A DB error
 * denies the request.
 */
export async function claimCheck(
  db: ReturnType<typeof createAdminClient>,
  key: string,
  day: string,
  limit: number,
): Promise<Claim> {
  const table = () => db.from('anon_checker_usage')
  const move = async (from: number, to: number) => {
    const { data, error } = await table()
      .update({ count: to, updated_at: new Date().toISOString() })
      .eq('ip_hash', key).eq('day', day).eq('count', from)
      .select('count')
    if (error) throw error
    return data.length > 0
  }
  const read = async () => {
    const { data, error } = await table().select('count').eq('ip_hash', key).eq('day', day).maybeSingle()
    if (error) throw error
    return data?.count ?? null
  }
  const release = async () => {
    try {
      for (let i = 0; i < 5; i++) {
        const used = await read()
        if (!used || await move(used, used - 1)) return
      }
    } catch (e) {
      console.error('[claimCheck] release', e)
    }
  }

  try {
    for (let i = 0; i < 5; i++) {
      const used = await read()
      if (used === null) {
        const { error } = await table().insert({ ip_hash: key, day, count: 1 })
        if (!error) return { status: 'ok', release }
        if (error.code !== '23505') throw error // 23505: someone was first, read again
        continue
      }
      if (used >= limit) return { status: 'limit', release: noop }
      if (await move(used, used + 1)) return { status: 'ok', release }
    }
  } catch (e) {
    console.error('[claimCheck]', e)
  }
  return { status: 'unavailable', release: noop }
}
