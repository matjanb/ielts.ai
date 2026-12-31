import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { paddle } from '@/lib/paddle/api.server'

export const runtime = 'nodejs'

// Create a Paddle customer-portal session for the signed-in user, where they can
// cancel their subscription, update their card and download invoices.
// Needs PADDLE_API_KEY (server-only). Without it, or for a user who never paid
// through Paddle, returns an error and the UI falls back to emailing support.
export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const apiKey = process.env.PADDLE_API_KEY
  if (!apiKey) return NextResponse.json({ error: 'Billing portal not configured' }, { status: 503 })

  // Live column is still `stripe_customer_id` (holds the Paddle customer id).
  const admin = createAdminClient()
  const { data: profile, error } = await admin
    .from('profiles').select('stripe_customer_id').eq('id', user.id).single()
  if (error) return NextResponse.json({ error: 'Profile lookup failed' }, { status: 500 })
  const customerId = profile?.stripe_customer_id
  if (!customerId || !customerId.startsWith('ctm_')) {
    return NextResponse.json({ error: 'No Paddle customer for this account' }, { status: 404 })
  }

  // Paddle finds the customer by the email typed at the checkout: somebody who paid
  // under another student's email must not open that student's invoices.
  try {
    const subs = await paddle<{ custom_data: { user_id?: string } | null }[]>(
      `/subscriptions?customer_id=${encodeURIComponent(customerId)}&per_page=200`)
    if (subs.some(s => s.custom_data?.user_id !== user.id)) {
      console.error('[paddle/portal] customer shared by several accounts', customerId)
      return NextResponse.json({ error: 'No Paddle customer for this account' }, { status: 404 })
    }
  } catch (e) {
    console.error('[paddle/portal] subscriptions', e)
    return NextResponse.json({ error: 'Billing portal unavailable' }, { status: 502 })
  }

  const base = process.env.NEXT_PUBLIC_PADDLE_ENV === 'sandbox'
    ? 'https://sandbox-api.paddle.com'
    : 'https://api.paddle.com'

  try {
    const res = await fetch(`${base}/customers/${encodeURIComponent(customerId)}/portal-sessions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
      cache: 'no-store',
    })
    const json = await res.json().catch(() => null)
    const url: unknown = json?.data?.urls?.general?.overview
    if (!res.ok || typeof url !== 'string') {
      console.error('[paddle/portal] session create failed', res.status, json?.error?.code)
      return NextResponse.json({ error: 'Billing portal unavailable' }, { status: 502 })
    }
    return NextResponse.json({ url })
  } catch (e) {
    console.error('[paddle/portal] request error', e)
    return NextResponse.json({ error: 'Billing portal unavailable' }, { status: 502 })
  }
}
