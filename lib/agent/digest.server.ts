import { firstName } from '@/lib/utils/firstName'
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '../types/database'
import { analyzeUser, pickPrimarySignal } from './signals.ts'
import { getResourceForSignal } from './resources.ts'
import { antiSpamVerdict } from './antiSpam.ts'
import { composeDigest } from './composer.server'
import { sendAgentMessage } from './send.server'
import { sendUpsell } from './upsell.server'

type Db = SupabaseClient<Database>

/** hard cap per cron run — a runaway user list can't run up the OpenAI bill */
const MAX_USERS_PER_RUN = 200

export type DigestOutcome =
  | 'sent'
  | 'silence'
  | 'already_sent_today'
  | 'same_signal_cooldown'
  | 'inactivity_cooldown'
  | 'error'

export async function digestForUser(db: Db, userId: string, now = new Date()): Promise<DigestOutcome> {
  const signals = await analyzeUser(db, userId, now)
  const primary = pickPrimarySignal(signals)
  if (!primary) return 'silence'

  // instant_reaction rows are constructor output and upsell rows are the free
  // channel's nudges — neither counts against the digest's one-per-day budget.
  const { data: recent, error } = await db
    .from('agent_messages')
    .select('sent_at, signal_type')
    .eq('user_id', userId)
    .not('signal_type', 'in', '(instant_reaction,upsell)')
    .order('sent_at', { ascending: false })
    .limit(5)

  // Without them the student could get the same message twice.
  if (error) throw new Error(`earlier messages not read: ${error.message}`)

  const verdict = antiSpamVerdict(recent, primary.type, now)
  if (verdict) return verdict

  const [resource, profileRes] = await Promise.all([
    getResourceForSignal(db, primary),
    db.from('profiles').select('full_name, preferred_language').eq('id', userId).maybeSingle(),
  ])

  if (profileRes.error) throw new Error(`profile not read: ${profileRes.error.message}`)
  const language = profileRes.data?.preferred_language ?? null
  const content = await composeDigest({
    firstName: firstName(profileRes.data?.full_name),
    language,
    signal: primary,
    resource,
  })

  // Writes in-app always; delivers to Telegram when linked + subscribed
  // (the second paywall check lives inside sendAgentMessage).
  await sendAgentMessage(db, {
    userId,
    signalType: primary.type,
    content,
    resourceUrl: resource?.url ?? null,
    language,
  })

  // Metering only — the digest is not user-initiated, so it bypasses gateAiRequest.
  await db.from('ai_usage').insert({ user_id: userId, feature: 'agent_digest' })

  return 'sent'
}

/** Every row of a read: the database returns 1000 at a time. */
async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const rows: T[] = []
  for (;;) {
    const { data, error } = await page(rows.length, rows.length + 999)
    if (error) throw new Error(`active students not read: ${error.message}`)
    rows.push(...data ?? [])
    if ((data?.length ?? 0) < 1000) return rows
  }
}

/** Users with any recorded activity in the last `days`. Throws when a read fails: "nobody was active" would be a guess. */
async function activeUserIds(db: Db, days: number): Promise<Set<string>> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString()
  const rows = await Promise.all([
    allRows((a, b) => db.from('user_attempts').select('user_id').gte('completed_at', since).order('id').range(a, b)),
    allRows((a, b) => db.from('writing_submissions').select('user_id').gte('created_at', since).order('id').range(a, b)),
    allRows((a, b) => db.from('speaking_submissions').select('user_id').gte('created_at', since).order('id').range(a, b)),
    allRows((a, b) => db.from('user_events').select('user_id').gte('created_at', since).order('id').range(a, b)),
  ])
  return new Set(rows.flat().map(r => r.user_id))
}

/** Users processed concurrently. Small: keeps DB/OpenAI load gentle while
 *  cutting wall-clock enough that 200 users fit the cron's 300s budget. */
const DIGEST_CONCURRENCY = 5

export async function runDailyDigest(db: Db): Promise<Record<string, number>> {
  const users = [...await activeUserIds(db, 14)].slice(0, MAX_USERS_PER_RUN)
  const tally: Record<string, number> = {}
  for (let i = 0; i < users.length; i += DIGEST_CONCURRENCY) {
    const outcomes = await Promise.all(
      users.slice(i, i + DIGEST_CONCURRENCY).map(async (userId): Promise<DigestOutcome> => {
        try {
          return await digestForUser(db, userId)
        } catch (e) {
          console.error(`[agent/digest] user ${userId}:`, e)
          return 'error'
        }
      }),
    )
    for (const outcome of outcomes) tally[outcome] = (tally[outcome] ?? 0) + 1
  }
  const upsells = await runInactivityUpsells(db)
  return { users: users.length, upsells, ...tally }
}

/**
 * Free linked users with no activity in the last 3 days get the hard-sell
 * inactivity nudge. sendUpsell itself skips subscribers, enforces the 72h
 * cooldown and the lifetime cap, so this loop can be dumb.
 */
async function runInactivityUpsells(db: Db): Promise<number> {
  const { data: links, error } = await db
    .from('telegram_links')
    .select('user_id')
    .not('telegram_chat_id', 'is', null)
    .limit(500)
  if (error) throw new Error(`telegram links not read: ${error.message}`)
  if (!links.length) return 0

  const active = await activeUserIds(db, 3)
  let sent = 0
  for (const { user_id } of links) {
    if (active.has(user_id)) continue
    try {
      if (await sendUpsell(db, { userId: user_id, kind: 'inactive' })) sent++
    } catch (e) {
      console.error(`[agent/upsell] user ${user_id}:`, e)
    }
  }
  return sent
}
