import 'server-only'

// Stops all Paddle charges of a user whose account is being deleted. Separate
// from "cancel renewal" in the settings: here access ends with the account, so
// the subscription ends immediately.

import { paddle } from './api.server'

interface BillingProfile {
  id: string
  subscription_status: string | null
  subscription_source: string | null
}

/** Throws when the charges could not be stopped: the account must then stay. */
export async function stopCharges(profile: BillingProfile, customerIds: string[]): Promise<void> {
  if (!customerIds.length) {
    // Paid under another account's email: the subscription runs, but we do not know its customer.
    if (profile.subscription_source === 'paddle' && profile.subscription_status !== 'free') throw new Error('the Paddle customer is not known')
    return
  }
  if (!process.env.PADDLE_API_KEY) {
    // 'free' means Paddle told us the subscription has ended.
    if (profile.subscription_status === 'free') return
    throw new Error('PADDLE_API_KEY is not set')
  }
  const subs = await paddle<{ id: string; custom_data: { user_id?: string } | null }[]>(
    `/subscriptions?customer_id=${encodeURIComponent(customerIds.join(','))}&status=active,past_due,paused,trialing&per_page=200`,
  )
  // Two site accounts can share one Paddle customer: touch only this user's.
  for (const sub of subs.filter(s => s.custom_data?.user_id === profile.id)) {
    await paddle(`/subscriptions/${sub.id}/cancel`, { effective_from: 'immediately' })
  }
}
