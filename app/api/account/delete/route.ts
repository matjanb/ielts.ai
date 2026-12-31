import { NextResponse } from 'next/server'
import { getApiUser, err, guarded } from '@/lib/api/helpers'
import { createAdminClient } from '@/lib/supabase/admin'
import { stopCharges } from '@/lib/paddle/closeAccount.server'
import { customersOf } from '@/lib/paddle/customers.server'
import { deleteAllRecordings } from '@/lib/services/speakingAudio.server'
import { reportError } from '@/lib/monitoring/report.server'

export const runtime = 'nodejs'

// Permanently delete the signed-in user's account. The order matters: stop the
// charges, remove the voice recordings, and only then the account itself (the
// profiles row and everything referencing it go via ON DELETE CASCADE). If a step
// fails, the account stays and the user can simply try again.
export const POST = guarded(async () => {
  const user = await getApiUser()
  if (!user) return err('Unauthorized', 401)

  const admin = createAdminClient()
  const { data: profile, error: profileErr } = await admin
    .from('profiles').select('id, stripe_customer_id, subscription_status, subscription_source').eq('id', user.id).maybeSingle()
  if (profileErr) {
    await reportError('account deletion: profile not read', profileErr)
    return err('Could not delete the account. Please try again.', 500)
  }

  if (profile) {
    try {
      // Historic column name; it holds a Paddle customer id (see the webhook).
      await stopCharges(profile, await customersOf(admin, user.id, profile.stripe_customer_id))
    } catch (e) {
      await reportError('account deletion: subscription not cancelled', e)
      return err('We could not cancel your subscription, so your account was not deleted. Please contact support and we will do it for you.', 502)
    }
  }

  try {
    await deleteAllRecordings(user.id)
    const { error } = await admin.auth.admin.deleteUser(user.id)
    if (error) throw error
  } catch (e) {
    await reportError('account deletion failed', e)
    return err('Could not delete the account. Please try again.', 500)
  }
  return NextResponse.json({ ok: true })
})
