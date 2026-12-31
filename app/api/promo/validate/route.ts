import { NextRequest, NextResponse } from 'next/server'
import { getApiUser, unavailable, err, guarded } from '@/lib/api/helpers'
import { createAdminClient } from '@/lib/supabase/admin'
import { withinDailyLimit } from '@/lib/services/checkerQuota.server'

// Enough for typos; too few to guess codes.
const DAILY_TRIES = 20

export const runtime = 'nodejs'

/** `reason` is what the page translates; `error` is for logs. */
const refuse = (reason: 'invalid' | 'expired' | 'usedUp' | 'tooMany', error: string, status: number) =>
  NextResponse.json({ error, reason }, { status })

// Validate a promo code typed on the subscription page. Returns the Paddle
// discount id to hand to the overlay checkout (Paddle then enforces the real
// price cut). Runs with the service role so the locked-down promo_codes table is
// readable; gating (active / expiry / cap) lives here, not in the client.
export const POST = guarded(async (request: NextRequest) => {
  const user = await getApiUser()
  if (!user) return err('Unauthorized', 401)

  let body: { code?: string }
  try {
    body = await request.json()
  } catch {
    return err('Invalid request body', 400)
  }

  const code = (body.code ?? '').trim().toUpperCase()
  if (!code) return refuse('invalid', 'Enter a promo code.', 400)

  const db = createAdminClient()
  if (!(await withinDailyLimit(db, 'promo', user.id, DAILY_TRIES))) {
    return refuse('tooMany', 'Too many attempts. Please try again tomorrow.', 429)
  }
  const { data: promo, error } = await db
    .from('promo_codes')
    .select('code, paddle_discount_id, description, percent_off, is_active, expires_at, max_redemptions, redemption_count')
    .eq('code', code)
    .maybeSingle()

  if (error) {
    console.error('[promo/validate]', error)
    return unavailable()
  }
  if (!promo || !promo.is_active) return refuse('invalid', 'This promo code is not valid.', 404)
  if (promo.expires_at && new Date(promo.expires_at).getTime() < Date.now()) {
    return refuse('expired', 'This promo code has expired.', 410)
  }
  if (promo.max_redemptions != null && promo.redemption_count >= promo.max_redemptions) {
    return refuse('usedUp', 'This promo code has reached its limit.', 410)
  }

  return NextResponse.json({
    code: promo.code,
    discountId: promo.paddle_discount_id,
    percentOff: promo.percent_off,
    description: promo.description,
  })
})
