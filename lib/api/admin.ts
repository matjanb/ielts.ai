import 'server-only'
import { cache } from 'react'
import type { User } from '@supabase/supabase-js'
import { DatabaseDownError } from '@/lib/supabase/databaseDown'
import { getApiUser } from '@/lib/api/helpers'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Returns the signed-in user ONLY if their profile has is_admin = true,
 * otherwise null. Throws when that cannot be read. The single gate for every admin page and admin API route —
 * checked server-side with the service-role key so it can't be bypassed.
 * Wrapped in React cache(): the layout and the page of one request share a
 * single lookup instead of asking Supabase twice.
 */
export const getAdminUser = cache(async (): Promise<User | null> => {
  const user = await getApiUser()
  if (!user) return null
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('profiles')
    .select('is_admin')
    .eq('id', user.id)
    .maybeSingle()
  if (error) throw new DatabaseDownError('the admin flag', error)
  return data?.is_admin ? user : null
})

/**
 * Record an admin action in admin_audit_log (migration 046). Never blocks the
 * action itself: if the log write fails, it is reported to the server log.
 */
export async function logAdminAction(
  adminId: string,
  action: string,
  targetId: string | null,
  details: Record<string, unknown> = {},
): Promise<void> {
  try {
    // admin_audit_log is newer than the generated types, hence the loose call.
    const db = createAdminClient() as unknown as {
      from: (t: string) => { insert: (row: object) => Promise<{ error: { message: string } | null }> }
    }
    const { error } = await db.from('admin_audit_log').insert({ admin_id: adminId, action, target_id: targetId, details })
    if (error) console.error('[admin-audit]', action, error.message)
  } catch (e) {
    console.error('[admin-audit]', action, e)
  }
}
