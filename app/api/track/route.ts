import { NextRequest, NextResponse } from 'next/server'
import { getApiUser, guarded } from '@/lib/api/helpers'
import { logEvent } from '@/lib/analytics/track.server'
import { FUNNEL_EVENTS, type FunnelEvent } from '@/lib/analytics/events'
import { createAdminClient } from '@/lib/supabase/admin'
import { clientIp, withinDailyLimit } from '@/lib/services/checkerQuota.server'

export const runtime = 'nodejs'

// Logged only by the server when they really happen (sign-up confirmed, Paddle
// paid). From the browser they would fake the conversion numbers in the admin.
const SERVER_ONLY: readonly FunnelEvent[] = ['signup_completed', 'purchase_completed']

// A visitor sends a few dozen events a day. The cap is high because many
// students share one mobile-carrier IP; it only stops scripts.
const DAILY_LIMIT_PER_IP = 2000
const MAX_METADATA_CHARS = 1000

export const POST = guarded(async (req: NextRequest) => {
  let body: { event?: string; path?: string; metadata?: Record<string, unknown> }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  const event = body.event as FunnelEvent
  if (!event || !FUNNEL_EVENTS.includes(event) || SERVER_ONLY.includes(event)) {
    return NextResponse.json({ ok: false }, { status: 400 })
  }
  const metadata =
    body.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata) &&
    JSON.stringify(body.metadata).length <= MAX_METADATA_CHARS
      ? body.metadata
      : undefined

  // Analytics may be lost but must never block the page: a broken counter lets it through.
  if (!(await withinDailyLimit(createAdminClient(), 'track', clientIp(req.headers), DAILY_LIMIT_PER_IP, { failOpen: true }))) {
    return NextResponse.json({ ok: false }, { status: 429 })
  }

  const user = await getApiUser()
  await logEvent(event, {
    userId: user?.id ?? null,
    path: typeof body.path === 'string' ? body.path.slice(0, 256) : null,
    metadata,
  })
  return NextResponse.json({ ok: true })
})
