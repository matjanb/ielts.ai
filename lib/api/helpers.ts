import 'server-only'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { signInDown } from '@/lib/supabase/signInDown'
import { isSubscriptionActive } from '@/lib/subscription'
import { mayGiveBack } from '@/lib/services/checkerQuota.server'

/** The database refuses a longer study session (migration 043). */
export const MAX_SESSION_MINUTES = 240

/** `null` means signed out. Throws DatabaseDownError when the sign-in service does not answer. */
export async function getApiUser() {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (signInDown(error)) throw new DatabaseDownError('the signed-in user', error)
  if (error || !user) return null
  return user
}

/** The database did not answer. Never treat it as "no subscription". */
export class DatabaseDownError extends Error {
  constructor(what: string, cause: unknown) {
    super(`Could not read ${what}`, { cause })
    this.name = 'DatabaseDownError'
  }
}

/** The answer for a request that could not check the user's plan. */
export const unavailable = () => err('Temporarily unavailable. Please try again in a moment.', 503)

/**
 * Wraps a route that asks who is signed in or what they paid for. When that
 * cannot be read, the student gets "try again in a moment", not a bare 500.
 */
export function guarded<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args)
    } catch (e) {
      if (!(e instanceof DatabaseDownError)) throw e
      console.error('[api]', e.message, e.cause)
      return unavailable()
    }
  }
}

/** Throws DatabaseDownError when the profile cannot be read. */
export async function hasActiveSubscription(userId: string): Promise<boolean> {
  const admin = createAdminClient()

  const { data: profile, error } = await admin
    .from('profiles')
    .select('subscription_status, subscription_expires_at, lifetime_access')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw new DatabaseDownError('the subscription', error)

  // Subscription-only — access requires an active paid plan, or a still-valid
  // paid period after cancellation. See lib/subscription.ts.
  return isSubscriptionActive(profile)
}

export async function recordUsage(userId: string, feature: string) {
  const admin = createAdminClient()
  const { error } = await admin.from('ai_usage').insert({ user_id: userId, feature })
  if (error) console.error('[recordUsage]', feature, error.message)
}

// ── Free-tier entitlement for the (expensive) AI endpoints ───────────────────

// Non-subscribers get exactly ONE full mock test, then everything locks. We
// meter this off lifetime ai_usage counts (every graded action is logged there,
// including Reading/Listening which we record for metering even though they
// spend no tokens). One mock = 1 Reading + 1 Listening + Writing Task 1 & 2 +
// one Speaking session. Every other feature (coach/roast, study plan,
// writing-coach chat, per-question explanations, standalone practice drills,
// vocabulary) is paid-only — 0 free uses.
export const FREE_LIFETIME_ALLOWANCE: Record<string, number> = {
  reading:           1, // one Reading test of the free mock
  listening:         1, // one Listening test of the free mock
  writing:           2, // Task 1 + Task 2 of the free mock
  speaking:          1, // one speaking session grade
  transcribe:        1, // that session's transcription
  speaking_realtime: 1, // one realtime speaking session
  band_estimate:     1, // one predicted overall band for the free mock
}

/**
 * Lifetime count of how many times this user has used `feature`.
 * FAIL-CLOSED: if the count query errors, report "allowance exhausted" rather
 * than 0 — otherwise an ai_usage hiccup would silently hand out unlimited free
 * usage of the paid AI endpoints.
 */
async function lifetimeUsageCount(userId: string, feature: string): Promise<number> {
  const admin = createAdminClient()
  const { count, error } = await admin
    .from('ai_usage')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('feature', feature)
  if (error) {
    console.error('[lifetimeUsageCount]', feature, error.message)
    return Number.MAX_SAFE_INTEGER
  }
  return count ?? 0
}

/**
 * May this user use a token-spending AI feature right now? Active subscribers
 * always can; otherwise only while still within the one-free-mock allowance for
 * this specific feature. See FREE_LIFETIME_ALLOWANCE.
 */
export async function canUseAiFeature(userId: string, feature: string): Promise<boolean> {
  if (await hasActiveSubscription(userId)) return true
  const free = FREE_LIFETIME_ALLOWANCE[feature] ?? 0
  if (free <= 0) return false
  return (await lifetimeUsageCount(userId, feature)) < free
}

export interface Entitlement {
  subscribed: boolean
  freeMockUsed: boolean
  // Nav/area keys the free user can no longer open (drives nav locks + the
  // central route guard). Empty for subscribers.
  locked: string[]
  // Whether the user finished the 3-question onboarding (gates the dashboard).
  onboardingCompleted: boolean
}

// Areas a free user can never open, apart from the one free mock taken inside
// /mock-tests/run. Standalone skills, practice drills, vocabulary,
// the study plan and the AI coach are paid from the start.
// Reading and Listening are open: their first three tests are free (tests.is_free),
// and the database serves the rest only to subscribers.
const FREE_ALWAYS_LOCKED = ['writing', 'speaking', 'vocabulary', 'studyPlan', 'roast', 'practice']

/**
 * Billing + onboarding state the client needs to tailor the UI. The free tier is
 * exactly ONE mock: standalone areas above are always locked, and Mock Tests
 * locks once `profiles.free_mock_used` flips (set atomically by /api/mock/start).
 * Driven by the authoritative flag, not derived ai_usage counts.
 * Throws DatabaseDownError when the profile cannot be read.
 */
export async function getEntitlement(userId: string): Promise<Entitlement> {
  const admin = createAdminClient()
  const { data: profile, error } = await admin
    .from('profiles')
    .select('subscription_status, subscription_expires_at, lifetime_access, onboarding_completed, free_mock_used')
    .eq('id', userId)
    .maybeSingle<{ subscription_status: string; subscription_expires_at: string | null; lifetime_access: boolean | null; onboarding_completed: boolean | null; free_mock_used: boolean | null }>()
  if (error) throw new DatabaseDownError('the profile', error)

  const onboardingCompleted = profile?.onboarding_completed === true

  if (isSubscriptionActive(profile)) {
    return { subscribed: true, freeMockUsed: true, locked: [], onboardingCompleted }
  }

  const freeMockUsed = profile?.free_mock_used === true
  const locked = [...FREE_ALWAYS_LOCKED]
  if (freeMockUsed) locked.push('mockTests')

  return { subscribed: false, freeMockUsed, locked, onboardingCompleted }
}

// ── Abuse protection for the (expensive) AI endpoints ────────────────────────

// Per-feature daily caps. Generous enough for real study, low enough that a
// runaway loop or a shared account can't run up an unbounded OpenAI bill.
export const AI_DAILY_LIMITS: Record<string, number> = {
  writing:          40,
  writing_coach:    20,
  speaking:         40,
  // A realtime test ends with one Whisper pass over the recording to derive the
  // session's fluency metrics, so transcribe needs a higher cap than the
  // once-per-test grade — but still one call per test, not per turn.
  speaking_realtime: 40, // one realtime session (one whole test) per token
  transcribe:       80,
  study_plan:       15,
  band_estimate:    80,
  test_explanation: 150,
}

/**
 * In-memory sliding-window burst limiter. Best-effort only: each serverless
 * instance keeps its own map, so this stops a tight per-instance loop, not a
 * distributed flood. The DB-backed daily quota handles sustained abuse. Move to
 * Upstash / Vercel KV when cross-instance guarantees are needed.
 */
const burstHits = new Map<string, number[]>()
function burstLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  const recent = (burstHits.get(key) ?? []).filter(t => now - t < windowMs)
  if (recent.length >= limit) { burstHits.set(key, recent); return false }
  recent.push(now)
  burstHits.set(key, recent)
  if (burstHits.size > 5000) {
    for (const [k, v] of burstHits) if (v.every(t => now - t > windowMs)) burstHits.delete(k)
  }
  return true
}

export type AiGate =
  | { error: NextResponse; release?: undefined }
  | { error: null; release: () => Promise<void> }

async function countUsage(userId: string, feature: string, since?: string): Promise<number | null> {
  let query = createAdminClient()
    .from('ai_usage')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('feature', feature)
  if (since) query = query.gte('created_at', since)
  const { count, error } = await query
  if (error || count === null) {
    console.error('[countUsage]', feature, error?.message)
    return null
  }
  return count
}

/**
 * Take one use of `feature` BEFORE spending tokens: subscription or free
 * allowance, burst cap, daily cap.
 *
 * The use is written first and counted second. Checking first and recording
 * after the AI answered let parallel requests all see "0 used" and slip past the
 * limit. Call `release()` when the request fails, so the user keeps the try.
 * Any DB error denies the request (fail-closed).
 */
export async function reserveAiUsage(userId: string, feature: string): Promise<AiGate> {
  if (!burstLimit(`ai:${userId}`, 15, 60_000)) {
    return { error: err('Too many requests. Please slow down and try again in a moment.', 429) }
  }
  let subscribed: boolean
  try {
    subscribed = await hasActiveSubscription(userId)
  } catch (e) {
    console.error('[reserveAiUsage]', feature, e)
    return { error: unavailable() }
  }
  const free = FREE_LIFETIME_ALLOWANCE[feature] ?? 0
  if (!subscribed && free <= 0) return { error: err('Subscription required.', 403) }

  const admin = createAdminClient()
  const { data: row, error } = await admin
    .from('ai_usage').insert({ user_id: userId, feature }).select('id').single()
  if (error || !row) {
    console.error('[reserveAiUsage]', feature, error?.message)
    return { error: unavailable() }
  }
  const remove = async () => {
    const { error: releaseErr } = await admin.from('ai_usage').delete().eq('id', row.id)
    if (releaseErr) console.error('[reserveAiUsage] release', feature, releaseErr.message)
  }
  const release = async () => { if (await mayGiveBack(admin, userId)) await remove() }

  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  // Both counts include the row written above, hence `>` rather than `>=`.
  const [daily, lifetime] = await Promise.all([
    countUsage(userId, feature, today.toISOString()),
    subscribed ? Promise.resolve(0) : countUsage(userId, feature),
  ])
  const limit = AI_DAILY_LIMITS[feature] ?? 60
  const denied =
    daily === null || lifetime === null ? unavailable()
    : !subscribed && lifetime > free ? err('Subscription required.', 403)
    : daily > limit ? err(`You've reached today's limit of ${limit} for this feature. It resets at midnight UTC.`, 429)
    : null
  if (denied) {
    await remove()
    return { error: denied }
  }
  return { error: null, release }
}

export function err(message: string, status: number) {
  return NextResponse.json({ error: message }, { status })
}
