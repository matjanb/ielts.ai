import 'server-only'
import { randomUUID } from 'node:crypto'
import { cookies } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { hashKey } from '@/lib/services/checkerQuota.server'
import { reportError } from '@/lib/monitoring/report.server'
import type { Database } from '@/lib/types/database'

type Essay = Omit<Database['public']['Tables']['writing_submissions']['Insert'], 'user_id' | 'id' | 'created_at'>

const COOKIE = 'guest_essays'
const DAYS = 7
const tokenHash = (token: string) => hashKey(`guest-essay:${token}`)

/** Keep a guest's graded essay for the account they may open. Returns false when it could not be kept. */
export async function keepGuestEssay(essay: Essay): Promise<boolean> {
  const db = createAdminClient()
  const store = await cookies()
  const token = store.get(COOKIE)?.value || randomUUID()
  const { error } = await db.from('guest_essays').insert({ token_hash: tokenHash(token), essay })
  if (error) {
    await reportError('checker: guest essay not kept', error)
    return false
  }
  store.set(COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: DAYS * 86_400,
  })
  const { error: oldErr } = await db.from('guest_essays').delete().lt('created_at', new Date(Date.now() - DAYS * 86_400_000).toISOString())
  if (oldErr) console.error('[guestEssays] old rows', oldErr)
  return true
}

/**
 * Move the essays checked in this browser into the account that has just signed in.
 * Never throws: sign-in must not fail because of it, and the cookie stays for a retry.
 */
export async function claimGuestEssays(userId: string): Promise<number> {
  try {
    const store = await cookies()
    const token = store.get(COOKIE)?.value
    if (!token) return 0
    const { data, error } = await createAdminClient().rpc('claim_guest_essays', { p_token_hash: tokenHash(token), p_user: userId })
    if (error) throw error
    store.delete(COOKIE)
    return data ?? 0
  } catch (e) {
    await reportError('checker: guest essay not moved to the account', e)
    return 0
  }
}
