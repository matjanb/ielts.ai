import 'server-only'
import { randomUUID } from 'node:crypto'
import { cookies } from 'next/headers'
import { after } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { claimCheck, hashKey, LIFETIME_DAY } from '@/lib/services/checkerQuota.server'
import { reportError } from '@/lib/monitoring/report.server'
import { UUID_RE } from '@/lib/utils/uuid'
import type { Database } from '@/lib/types/database'

type Essay = Omit<Database['public']['Tables']['writing_submissions']['Insert'], 'user_id' | 'id' | 'created_at'>

// __Host-: only this exact site can set it, not another subdomain of ours.
const COOKIE = process.env.NODE_ENV === 'production' ? '__Host-guest_essays' : 'guest_essays'
const DAYS = 7
const oldest = (days = DAYS) => new Date(Date.now() - days * 86_400_000).toISOString()
const tokenHash = (token: string) => hashKey(`guest-essay:${token}`)

async function browserToken(): Promise<string | undefined> {
  const token = (await cookies()).get(COOKIE)?.value
  return token && UUID_RE.test(token) ? token : undefined
}

/** Keep a guest's graded essay for the account they may open. False when it could not be kept. */
export async function keepGuestEssay(essay: Essay): Promise<boolean> {
  const db = createAdminClient()
  const token = await browserToken() ?? randomUUID()
  const { error } = await db.from('guest_essays').insert({ token_hash: tokenHash(token), essay }).abortSignal(AbortSignal.timeout(8_000))
  if (error) {
    await reportError('checker: guest essay not kept', error)
    return false
  }
  ;(await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: DAYS * 86_400 })
  after(() => deleteOldGuestEssays())
  return true
}

/** The privacy page promises 7 days. Runs after every guest check and once a day (api/agent/digest). */
export async function deleteOldGuestEssays(daysEarly = 0): Promise<void> {
  const { error } = await createAdminClient().from('guest_essays').delete().lt('created_at', oldest(DAYS - daysEarly))
  if (error) await reportError('checker: old guest essays not deleted', error)
}

/** How many essays checked in this browser wait for an account. */
export async function waitingGuestEssays(): Promise<number> {
  const token = await browserToken()
  if (!token) return 0
  const { count, error } = await createAdminClient().from('guest_essays')
    .select('id', { count: 'exact', head: true }).eq('token_hash', tokenHash(token)).gt('created_at', oldest())
  if (error) throw error
  return count ?? 0
}

/**
 * Move them into the student's account, newest first. Costs one quick check of the
 * student's own few: checking signed out must not be a way around that limit.
 * A subscriber (`limit` null) pays nothing: their full checks have no such limit.
 */
export async function claimGuestEssays(userId: string, limit: number | null): Promise<{ status: 'ok' | 'limit' | 'unavailable'; ids: string[] }> {
  const token = await browserToken()
  if (!token || await waitingGuestEssays() === 0) return { status: 'ok', ids: [] }
  const db = createAdminClient()
  const check = limit === null ? null : await claimCheck(db, hashKey(`user:${userId}`), LIFETIME_DAY, limit)
  if (check && check.status !== 'ok') return { status: check.status, ids: [] }
  const { data, error } = await db.rpc('claim_guest_essays', { p_token_hash: tokenHash(token), p_user: userId })
  if (error || !data?.length) await check?.release()
  if (error) throw error
  ;(await cookies()).delete({ name: COOKIE, path: '/', secure: process.env.NODE_ENV === 'production' })
  return { status: 'ok', ids: data ?? [] }
}
