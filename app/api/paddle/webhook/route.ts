/* eslint-disable @typescript-eslint/no-explicit-any */
import { UUID_RE } from '@/lib/utils/uuid'
import { NextRequest, NextResponse } from 'next/server'
import { verifyPaddleSignature } from '@/lib/paddle/server'
import { paddle } from '@/lib/paddle/api.server'
import { customersOf, rememberCustomer } from '@/lib/paddle/customers.server'
import { createAdminClient } from '@/lib/supabase/admin'
import { logEventForUser } from '@/lib/analytics/track.server'
import { reportError } from '@/lib/monitoring/report.server'
import type { Database } from '@/lib/types/database'

export const runtime = 'nodejs'

const DAY_MS = 24 * 60 * 60 * 1000

// Plan id -> nominal length, used only as a fallback when Paddle doesn't send a
// period end (e.g. a one-time charge). 31 days is the safe default for an
// unrecognised plan: access still lapses instead of lasting forever.
const PLAN_DAYS: Record<string, number> = { '1mo': 30, '3mo': 90, '12mo': 365 }
const FALLBACK_DAYS = 31
// A renewal whose card was refused: Paddle tries again for some weeks, and the
// student keeps Pro for this long after the paid period ended.
const GRACE_DAYS = 7

/** Reverse map: Paddle Price ID -> our plan id ('1mo' | '3mo' | '12mo'). */
function priceIdToPlan(priceId?: string): string | undefined {
  if (!priceId) return undefined
  if (priceId === process.env.NEXT_PUBLIC_PADDLE_PRICE_1MO) return '1mo'
  if (priceId === process.env.NEXT_PUBLIC_PADDLE_PRICE_3MO) return '3mo'
  if (priceId === process.env.NEXT_PUBLIC_PADDLE_PRICE_12MO) return '12mo'
  // Subscribers who bought before a price change renew on the old price id.
  // PADDLE_LEGACY_PRICE_IDS lists them as "1mo:pri_a,3mo:pri_b,12mo:pri_c".
  for (const pair of (process.env.PADDLE_LEGACY_PRICE_IDS ?? '').split(',')) {
    const [plan, id] = pair.trim().split(':')
    if (id && id === priceId && plan in PLAN_DAYS) return plan
  }
  return undefined
}

/** Pull the purchased plan id out of an event's line items, if recognisable. */
function planFromEvent(data: any): string | undefined {
  const items: any[] = Array.isArray(data?.items) ? data.items : []
  for (const it of items) {
    const plan = priceIdToPlan(it?.price?.id ?? it?.price_id)
    if (plan) return plan
  }
  return undefined
}

type Subscription = {
  id: string
  customer_id?: string
  status: string
  custom_data: { user_id?: string } | null
  items?: unknown[]
  current_billing_period: { starts_at?: string; ends_at?: string } | null
}

/** The account that a purchase names. The text comes from the payer's browser. */
const accountIn = (custom: { user_id?: unknown } | null | undefined): string | undefined =>
  typeof custom?.user_id === 'string' && UUID_RE.test(custom.user_id) ? custom.user_id : undefined

type OtherAccess = { plan: string; expiresAt: string; customerId?: string }

/**
 * Another subscription of the same account that is still paid for. The end or the
 * refund of one must not close what the student pays for with the other. Throws
 * when Paddle does not answer: it then sends the event again, and nobody who pays
 * is closed on a guess.
 */
async function otherAccess(userId: string, customerIds: string[], exceptId: unknown): Promise<OtherAccess | null> {
  if (!customerIds.length) return null
  // Several customers when this account was paid for under more than one email.
  const subs = await paddle<Subscription[]>(`/subscriptions?customer_id=${encodeURIComponent(customerIds.join(','))}&status=active&per_page=200`)
  let best: OtherAccess | null = null
  for (const s of Array.isArray(subs) ? subs : []) {
    const plan = planFromEvent(s)
    const expiresAt = s.current_billing_period?.ends_at
    if (s.id === exceptId || s.status !== 'active' || s.custom_data?.user_id !== userId || !plan || !expiresAt) continue
    if (Date.parse(expiresAt) > Math.max(Date.now(), best ? Date.parse(best.expiresAt) : 0)) best = { plan, expiresAt, customerId: s.customer_id }
  }
  return best
}

export async function POST(request: NextRequest) {
  const secret = process.env.PADDLE_WEBHOOK_SECRET
  if (!secret) return NextResponse.json({ error: 'Paddle not configured' }, { status: 503 })

  const raw = await request.text() // raw body is required for signature verification
  if (!verifyPaddleSignature(raw, request.headers.get('paddle-signature'), secret)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  let event: any
  try { event = JSON.parse(raw) } catch { return NextResponse.json({ error: 'Invalid body' }, { status: 400 }) }

  const admin = createAdminClient()

  // Idempotency: claim this event_id once. A unique-violation means Paddle is
  // retrying an event we already handled — ack and stop so the status can't
  // flip-flop. Any other insert error is logged but we still process (don't drop
  // a real event because the ledger hiccuped).
  const eventId: string | undefined = typeof event?.event_id === 'string' ? event.event_id : undefined
  if (eventId) {
    const { error: claimErr } = await admin
      .from('processed_webhooks')
      .insert({ event_id: eventId, event_type: event?.event_type ?? null })
    if (claimErr) {
      if (claimErr.code === '23505') return NextResponse.json({ received: true, duplicate: true })
      console.error('[paddle/webhook] dedup insert error', claimErr)
    }
  }

  async function payerOf(userId: string) {
    const { data: payer, error } = await admin.from('profiles')
      .select('subscription_source, subscription_plan, subscription_expires_at, stripe_customer_id').eq('id', userId).maybeSingle()
    if (error) throw new Error(`profile read failed: ${error.message}`)
    return payer
  }

  // Apply a profile change. `expiresAt` is written verbatim when provided
  // (undefined leaves the existing date untouched). Access is decided by
  // lib/subscription.ts from lifetime_access + subscription_expires_at, never
  // from subscription_status alone — so every paid grant MUST carry a date.
  async function setStatus(
    userId: string,
    status: 'pro' | 'free' | 'cancelled',
    opts: { customerId?: string; expiresAt?: string; plan?: string; source?: 'paddle'; paid?: boolean } = {},
  ) {
    const patch: Database['public']['Tables']['profiles']['Update'] = {
      subscription_status: status,
      // lifetime_access is deliberately NOT touched here: it's an admin-only
      // grant, and a Paddle event (e.g. a cancelled trial sub) must never
      // revoke it. Access checks treat lifetime as an independent OR-branch.
      updated_at: new Date().toISOString(),
    }
    // A real payment marks the account as having paid at least once (for referral
    // conversion counts). We only ever set it true — it never gets cleared.
    if (opts.paid) patch.has_paid = true
    // NOTE: the live DB column is still named `stripe_customer_id` (the Paddle
    // rename migration 012 was never applied). We store the Paddle customer id
    // here so the whole update doesn't fail on an unknown column. Apply
    // migration 012 to rename it to paddle_customer_id, then update this line.
    if (opts.customerId) patch.stripe_customer_id = opts.customerId
    if (opts.expiresAt) patch.subscription_expires_at = opts.expiresAt
    if (opts.plan) patch.subscription_plan = opts.plan
    if (opts.source) patch.subscription_source = opts.source
    // A silently failed update here means a paid user without access — the
    // worst failure mode this route has. Throw so the caller returns 5xx and
    // Paddle retries the event.
    const save = () => admin.from('profiles').update(patch).eq('id', userId).select('id')
    let { data: updated, error } = await save()
    // Paddle finds the customer by the email typed at the checkout, and one customer
    // belongs to one account here. A payment under another account's email opens Pro
    // all the same; the customer, its invoices and its portal stay where they are.
    if (error?.code === '23505' && patch.stripe_customer_id) {
      await reportError('paddle webhook: a customer paid for a second account', new Error(opts.customerId))
      delete patch.stripe_customer_id
      ;({ data: updated, error } = await save())
    }
    if (error) throw new Error(`profiles update failed: ${error.message}`)
    if (!updated?.length && status !== 'pro') {
      // The account was deleted, and deletion cancels the subscription: there is
      // no access left to close. A payment without an account still throws.
      console.warn(`[paddle/webhook] ${status} for a deleted account`)
      return
    }
    if (!updated?.length) throw new Error(`profiles update matched no row for user ${userId}`)
  }

  // Closes the access that one subscription gave, unless another one is still paid
  // for. Time that an admin gave was not bought with it and stays.
  async function close(userId: string, status: 'free' | 'cancelled', opts: { expiresAt?: string; plan?: string; source?: 'paddle' }, customerId: string | undefined, subscriptionId: unknown) {
    const payer = await payerOf(userId)
    if (payer?.subscription_source === 'admin') {
      console.info(`[paddle/webhook] ${userId} has access from an admin: unchanged`)
      return
    }
    const other = await otherAccess(userId, await customersOf(admin, userId, customerId, payer?.stripe_customer_id), subscriptionId)
    if (other) await setStatus(userId, 'pro', { ...other, source: 'paddle' })
    else await setStatus(userId, status, opts)
  }

  // Revoke paid access after a full refund or a chargeback.
  //
  //  • refund     — only once Paddle reports status 'approved' (refunds start as
  //                 'pending_approval' and can be rejected), and only a FULL
  //                 refund; a partial refund keeps access.
  //  • chargeback — Paddle creates these already approved; always revoke.
  //
  // lifetime_access is never touched (admin-only grant). has_paid stays true: it
  // records that a payment happened, for referral reporting.
  //
  // IMPORTANT for whoever issues the refund: a refund alone does NOT cancel the
  // Paddle subscription. Cancel it as well (effective immediately), otherwise a
  // later subscription.updated / renewal will grant access again and charge again.
  async function handleAdjustment(data: any) {
    const action = data?.action
    const status = data?.status
    const items: any[] = Array.isArray(data?.items) ? data.items : []
    const isFull = data?.type === 'full' || (items.length > 0 && items.every(it => it?.type === 'full'))

    const revoke =
      (action === 'refund' && status === 'approved' && isFull) ||
      (action === 'chargeback' && status === 'approved')

    if (!revoke) {
      if (action === 'refund' || action === 'chargeback') {
        console.info(`[paddle/webhook] adjustment ${data?.id} ${action}/${status} type=${data?.type ?? 'unknown'} — access unchanged`)
      }
      return
    }

    // Only the subscription says which account it was bought for. The customer does
    // not: anyone can pay under a student's email, and a refund of that payment must
    // not close the student's own Pro. A failed read throws, so that Paddle repeats it.
    const sub = typeof data?.subscription_id === 'string'
      ? await paddle<{ custom_data: { user_id?: string } | null }>(`/subscriptions/${encodeURIComponent(data.subscription_id)}`)
      : null
    const boughtFor = accountIn(sub?.custom_data)
    if (!boughtFor) {
      await reportError(`paddle webhook: ${action} ${data?.id} names no account, close its access by hand`, new Error(String(data?.customer_id)))
      await cancelSubscription(data?.subscription_id, `refund ${data?.id}`)
      return
    }

    const nowIso = new Date().toISOString()
    await close(boughtFor, 'free', { expiresAt: nowIso }, data?.customer_id, data.subscription_id)
    console.info(`[paddle/webhook] ${action} adjustment ${data?.id}: processed`)

    await cancelSubscription(data?.subscription_id, `refund ${data?.id}`)
  }

  // A refund doesn't stop the subscription in Paddle: without this the customer
  // would be charged again at renewal (and the renewal would re-grant access).
  // Best-effort: needs PADDLE_API_KEY; on failure we log loudly and still ack,
  // because access is already revoked and a retry wouldn't fix a missing key.
  // The same stops the charges of an account that is gone, and an unpaid old
  // subscription when the student has bought a new one.
  async function cancelSubscription(subscriptionId: unknown, why: string) {
    if (typeof subscriptionId !== 'string' || !subscriptionId.startsWith('sub_')) return
    const apiKey = process.env.PADDLE_API_KEY
    if (!apiKey) {
      console.error(`[paddle/webhook] PADDLE_API_KEY not set — cancel subscription ${subscriptionId} manually in Paddle (${why})`)
      return
    }
    const base = process.env.NEXT_PUBLIC_PADDLE_ENV === 'sandbox' ? 'https://sandbox-api.paddle.com' : 'https://api.paddle.com'
    try {
      const res = await fetch(`${base}/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ effective_from: 'immediately' }),
        cache: 'no-store',
      })
      if (res.ok) {
        console.info(`[paddle/webhook] subscription ${subscriptionId} cancelled: ${why}`)
        return
      }
      const json = await res.json().catch(() => null)
      // May also mean it was already cancelled by hand — check in Paddle.
      await reportError(`paddle webhook: ${subscriptionId} is not cancelled (${why}), cancel it by hand in Paddle`, { status: res.status, message: json?.error?.code })
    } catch (e) {
      await reportError(`paddle webhook: ${subscriptionId} is not cancelled (${why}), cancel it by hand in Paddle`, e)
    }
  }

  try {
    let data = event?.data ?? {}
    // Events can arrive late or out of order: an old "active" must not reopen a
    // subscription that has ended since, and neither must an old payment of it.
    // Paddle's present answer decides.
    const isSub = String(event?.event_type).startsWith('subscription.')
    const subId: unknown = isSub ? data.id : event?.event_type === 'transaction.completed' ? data.subscription_id : undefined
    let subStatus: string | undefined = isSub ? data.status : undefined
    if (typeof subId === 'string') {
      try {
        const now = await paddle<Subscription>(`/subscriptions/${encodeURIComponent(subId)}`)
        if (now?.id === subId) {
          // The subscription's own period, except while its renewal is not paid: a
          // payment then counts for the period that it names itself.
          data = isSub ? { ...data, ...now } : { ...data, current_billing_period: now.status === 'past_due' ? undefined : now.current_billing_period }
          subStatus = now.status
        }
      } catch (e) {
        await reportError('paddle webhook: the subscription could not be read, its event was used as it came', e)
      }
    }
    // user_id is attached as custom data at checkout time.
    const userId = accountIn(data.custom_data)
    const customerId = typeof data.customer_id === 'string' ? data.customer_id : undefined
    let plan = planFromEvent(data)
    // The Paddle discount applied to this purchase, if any. Transactions carry
    // `discount_id`; subscriptions carry a `discount` object. We use it to credit
    // the matching promo code (record_promo_redemption dedupes per user).
    const discountId: string | undefined =
      (typeof data.discount_id === 'string' && data.discount_id) ||
      (typeof data.discount?.id === 'string' && data.discount.id) ||
      undefined

    // Credit a promo redemption for a granting event. Idempotent per (code, user)
    // in the DB, so webhook retries and renewals never double-count.
    async function recordPromo() {
      if (!userId || !discountId) return
      const { error } = await admin.rpc('record_promo_redemption', {
        p_discount_id: discountId,
        p_user_id: userId,
      })
      if (error) console.error('[paddle/webhook] promo redemption', error)
    }
    // End of the current paid period as reported by Paddle (the authoritative
    // date for an active subscription).
    const paddlePeriodEnd: string | undefined =
      (typeof data.current_billing_period?.ends_at === 'string' && data.current_billing_period.ends_at) ||
      // Transactions name it differently.
      (typeof data.billing_period?.ends_at === 'string' && data.billing_period.ends_at) ||
      (typeof data.next_billed_at === 'string' && data.next_billed_at) ||
      undefined

    // A price that is not ours must not open Pro: anyone can put another price of
    // the Paddle account into the checkout. Throwing alerts us and makes Paddle
    // repeat the event for two days, so a real price missing from the settings
    // (PADDLE_LEGACY_PRICE_IDS) can be added and the buyer still gets access.
    // A subscription that already gave Pro goes on, for the period Paddle names: an
    // old price missing from the settings is our mistake, and we still get the alert.
    const requireKnownPrice = async (userId: string) => {
      if (plan) return
      const payer = await payerOf(userId)
      const goesOn = event.event_type === 'subscription.updated' && paddlePeriodEnd && payer?.subscription_source === 'paddle' && payer.stripe_customer_id === customerId
      const current = goesOn ? payer.subscription_plan : null
      if (!current || !(current in PLAN_DAYS)) throw new Error(`unknown price in ${event.event_type} ${data.id ?? ''}: no access given`)
      plan = current
      await reportError(`paddle webhook: add this price to PADDLE_LEGACY_PRICE_IDS (${data.id ?? event.event_type})`, new Error('unknown price of a paying subscriber'))
    }

    // A GRANT always needs a paid-through date. Prefer Paddle's; if it's
    // missing (e.g. a one-time charge), fall back to the plan's nominal length so
    // access is bounded instead of permanent.
    const grantExpiry = (): string => {
      // Also when it has passed: an old event that comes late buys no new time.
      if (paddlePeriodEnd) return paddlePeriodEnd
      const days = (plan && PLAN_DAYS[plan]) || FALLBACK_DAYS
      console.warn(`[paddle/webhook] no period end from Paddle; bounding access to ${days}d (plan=${plan ?? 'unknown'})`)
      return new Date(Date.now() + days * DAY_MS).toISOString()
    }

    // Refunds and chargebacks arrive as Paddle "adjustments". An adjustment carries
    // NO custom_data, so we can't use userId here: its subscription names the account.
    // Without this branch a refunded buyer kept Pro until the period ran out.
    if (event.event_type === 'adjustment.created' || event.event_type === 'adjustment.updated') {
      await handleAdjustment(data)
    }

    // The account is named by the browser of whoever pays, so a payment only ever
    // adds: it never shortens access that is already paid for, and never puts its
    // own customer in the place of the one whose subscription is running.
    const grant = async (userId: string) => {
      const payer = await payerOf(userId)
      if (!payer) {
        await reportError(`paddle webhook: ${data.id ?? ''} pays for an account that does not exist, its subscription is cancelled; refund it by hand`, new Error(String(customerId)))
        await cancelSubscription(subId, 'the account is gone')
        return
      }
      // First of all, so that deleting the account finds its charges even when the
      // price is unknown. A failure here must not hold back Pro: it is thrown at the end.
      const unsaved = await rememberCustomer(admin, userId, customerId).then(() => null, (e: Error) => e)
      await requireKnownPrice(userId)
      const until = payer?.subscription_expires_at ?? ''
      const expiresAt = grantExpiry()
      const longer = Date.parse(until) > Date.parse(expiresAt)
      const taken = Date.parse(until) > Date.now() && payer?.stripe_customer_id?.startsWith('ctm_') && customerId && payer.stripe_customer_id !== customerId
      if (taken) await reportError(`paddle webhook: a second customer pays for ${userId}, ask whether they meant to pay twice`, new Error(customerId))
      await setStatus(userId, 'pro', {
        customerId: taken ? undefined : customerId,
        // Longer time is there already: whoever gave it stays its source.
        ...(longer ? {} : { expiresAt, plan, source: 'paddle' as const }),
        paid: true,
      })
      if (unsaved) throw unsaved
      if (event.event_type === 'subscription.created') await dropUnpaid(userId, payer.stripe_customer_id)
    }

    // The renewal of an old subscription failed and the student bought a new one:
    // the old one must not be charged when Paddle tries its card again.
    const dropUnpaid = async (userId: string, before: string | null) => {
      try {
        const ids = await customersOf(admin, userId, customerId, before)
        if (!ids.length) return
        const unpaid = await paddle<Subscription[]>(`/subscriptions?customer_id=${encodeURIComponent(ids.join(','))}&status=past_due&per_page=200`)
        for (const s of Array.isArray(unpaid) ? unpaid : []) {
          if (s.status === 'past_due' && s.id !== data.id && s.custom_data?.user_id === userId) await cancelSubscription(s.id, 'a new one was bought')
        }
      } catch (e) {
        await reportError(`paddle webhook: could not look for an unpaid old subscription of ${userId}, check it by hand`, e)
      }
    }

    if (userId) {
      const running = subStatus === undefined || subStatus === 'active' || subStatus === 'trialing'
      const what = !isSub || running ? event.event_type : subStatus === 'canceled' ? 'subscription.canceled' : 'subscription.updated'
      switch (what) {
        case 'subscription.created':
        case 'subscription.activated':
        case 'transaction.completed':
          if (subStatus === 'canceled' || subStatus === 'paused') {
            await reportError(`paddle webhook: payment ${data.id ?? ''} of a ${subStatus} subscription gave no access, check whether to refund it`, new Error(String(subId)))
            break
          }
          await grant(userId)
          await recordPromo()
          await logEventForUser('purchase_completed', userId, { plan, event_type: event.event_type })
          break
        case 'subscription.updated': {
          // While active, keep 'pro' and extend the paid-through date. When not
          // active (cancellation scheduled, paused, past_due), mark 'cancelled'
          // but keep the date until which it is paid. A renewal that failed has
          // already moved Paddle's period to the unpaid one: its start counts.
          if (subStatus === 'active' || subStatus === 'trialing') {
            await grant(userId)
            break
          }
          const unpaidFrom = Date.parse(data.current_billing_period?.starts_at ?? '')
          const paidUntil = subStatus === 'paused' ? undefined
            : subStatus !== 'past_due' ? paddlePeriodEnd
            : Number.isNaN(unpaidFrom) ? undefined : new Date(unpaidFrom + GRACE_DAYS * DAY_MS).toISOString()
          await close(userId, 'cancelled', { expiresAt: plan ? paidUntil : undefined, plan, source: 'paddle' }, customerId, data.id)
          break
        }
        case 'subscription.canceled':
          // It never gave access, so its end takes none away and gives none.
          if (!plan) { console.error(`[paddle/webhook] ${data.id ?? ''} ended with an unknown price: access unchanged`); break }
          // Fires when the subscription truly ends. Use Paddle's period end (now
          // in the past); if absent, end access now. Either way it lapses.
          await close(userId, 'free', { expiresAt: paddlePeriodEnd ?? new Date().toISOString(), plan, source: 'paddle' }, customerId, data.id)
          break
        default:
          break
      }
    } else if (event.event_type === 'transaction.completed') {
      // Money came in and nobody got anything for it.
      await reportError(`paddle webhook: payment ${data.id ?? ''} names no account`, new Error(String(customerId)))
    }
  } catch (e) {
    await reportError(`paddle webhook: ${event?.event_type ?? 'unknown event'}`, e)
    // Release the dedup claim (otherwise Paddle's retry would be swallowed as a
    // duplicate) and return 5xx so Paddle actually retries the event.
    if (eventId) {
      const { error: releaseErr } = await admin
        .from('processed_webhooks').delete().eq('event_id', eventId)
      if (releaseErr) {
        console.error(`[paddle/webhook] FAILED to release claim for ${eventId} — event is lost to dedup, fix manually:`, releaseErr)
      }
    }
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}
