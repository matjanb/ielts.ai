import 'server-only'
import { createHash } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { DatabaseDownError } from '@/lib/supabase/databaseDown'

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

/** Salted hash, so counter rows never hold a raw IP, user id or chat id. */
export function hashKey(value: string): string {
  const salt = process.env.ANON_HASH_SALT ?? 'ielts-checker'
  return createHash('sha256').update(value + salt).digest('hex')
}

/** The caller's IP as Vercel reports it. */
export function clientIp(headers: Headers): string {
  return (headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown'
}

/**
 * A daily limit for anything that can be guessed or spammed (promo codes,
 * Telegram link codes, analytics). Reuses the checker's counter table with a
 * scoped key. `failOpen` lets the request through when the counter itself is
 * down, for things where a missed limit costs nothing.
 */
export async function withinDailyLimit(
  db: ReturnType<typeof createAdminClient>,
  scope: string,
  id: string,
  limit: number,
  { failOpen = false } = {},
): Promise<boolean> {
  const claim = await claimCheck(db, hashKey(`${scope}:${id}`), new Date().toISOString().slice(0, 10), limit)
  if (claim.status === 'unavailable') {
    if (failOpen) return true
    // Not "too many attempts": the caller answers that we are down.
    throw new DatabaseDownError('the daily limit', scope)
  }
  return claim.status === 'ok'
}

/**
 * A failed request gives its try back, but only a few times a day: a text can be
 * written so that the AI answers and the grading still fails, and every such
 * request costs us money.
 */
export const mayGiveBack = (db: ReturnType<typeof createAdminClient>, id: string) =>
  withinDailyLimit(db, 'ai-failed', id, 5, { failOpen: true })

// Signed-in users (onboarding aha flow) get a small lifetime pool of lean checks
// instead of the daily limit per IP: mobile carriers share IPs across whole cohorts.
const USER_LIFETIME_LIMIT = 5
// Extra checks granted while the Telegram bot is linked (onboarding bonus).
const TELEGRAM_BONUS_CHECKS = 2
/** The counter table is keyed by day; a fixed day makes a lifetime counter. */
export const LIFETIME_DAY = '1970-01-01'

/** Quick checks that this student has for life. */
export async function checksFor(userId: string): Promise<number> {
  const { data } = await createAdminClient().from('telegram_links').select('telegram_chat_id').eq('user_id', userId).maybeSingle()
  return USER_LIFETIME_LIMIT + (data?.telegram_chat_id ? TELEGRAM_BONUS_CHECKS : 0)
}
