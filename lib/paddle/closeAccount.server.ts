import 'server-only'

// Stops all Paddle charges of a user whose account is being deleted. Separate
// from "cancel renewal" in the settings: here access ends with the account, so
// the subscription ends immediately.
//
// PADDLE_API_KEY needs: subscription read and write.

async function paddle<T>(path: string, body?: unknown): Promise<T> {
  const base = process.env.NEXT_PUBLIC_PADDLE_ENV === 'sandbox'
    ? 'https://sandbox-api.paddle.com'
    : 'https://api.paddle.com'
  const res = await fetch(base + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      Authorization: `Bearer ${process.env.PADDLE_API_KEY}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(`Paddle API ${res.status}: ${json?.error?.code ?? 'unknown'}`)
  return json.data as T
}

interface BillingProfile {
  id: string
  /** Historic column name; it holds the Paddle customer id (see the webhook). */
  stripe_customer_id: string | null
  subscription_status: string | null
}

/** Throws when the charges could not be stopped: the account must then stay. */
export async function stopCharges(profile: BillingProfile): Promise<void> {
  const customerId = profile.stripe_customer_id
  if (!customerId?.startsWith('ctm_')) return
  if (!process.env.PADDLE_API_KEY) {
    // 'free' means Paddle told us the subscription has ended.
    if (profile.subscription_status === 'free') return
    throw new Error('PADDLE_API_KEY is not set')
  }
  const subs = await paddle<{ id: string; custom_data: { user_id?: string } | null }[]>(
    `/subscriptions?customer_id=${encodeURIComponent(customerId)}&status=active,past_due,paused,trialing&per_page=50`,
  )
  // Two site accounts can share one Paddle customer: touch only this user's.
  for (const sub of subs.filter(s => s.custom_data?.user_id === profile.id)) {
    await paddle(`/subscriptions/${sub.id}/cancel`, { effective_from: 'immediately' })
  }
}
