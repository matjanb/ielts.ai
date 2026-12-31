import { NextRequest, NextResponse } from 'next/server'
import { getAdminUser, logAdminAction } from '@/lib/api/admin'
import { createAdminClient } from '@/lib/supabase/admin'
import { err, guarded } from '@/lib/api/helpers'
import { paddle } from '@/lib/paddle/api.server'

export const runtime = 'nodejs'

// Coerce optional numeric fields ("", null, "30") to a clean int or null.
function toIntOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? Math.trunc(n) : null
}

/**
 * Switch the discount in Paddle itself. A browser that already has its id can
 * use it at the checkout for as long as Paddle accepts it, whatever our table says.
 */
async function switchDiscount(discountId: string, on: boolean): Promise<boolean> {
  try {
    await paddle(`/discounts/${encodeURIComponent(discountId)}`, { status: on ? 'active' : 'archived' }, 'PATCH')
    return true
  } catch (e) {
    // Mistyped when the code was made: there is no discount to switch off.
    if (!on && String(e).includes('Paddle API 404')) return true
    console.error('[admin/promo-codes] Paddle discount', discountId, e)
    return false
  }
}

/** Another working code with the same discount: then the discount must stay on. */
async function sharedDiscount(db: ReturnType<typeof createAdminClient>, code: string, discountId: string): Promise<boolean> {
  const { data, error } = await db
    .from('promo_codes').select('code').eq('paddle_discount_id', discountId).eq('is_active', true).neq('code', code).limit(1)
  if (error) throw error
  return data.length > 0
}

const PADDLE_FAILED = 'the discount could not be switched off in Paddle, so it can still be used by someone who applied it before. Try again or archive it in Paddle.'

// List every promo code with its redemption count.
export const GET = guarded(async () => {
  const admin = await getAdminUser()
  if (!admin) return err('Forbidden', 403)

  const db = createAdminClient()
  const { data, error } = await db
    .from('promo_codes')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) {
    console.error('[admin/promo-codes]', error)
    return err('Failed to load promo codes', 500)
  }
  return NextResponse.json({ codes: data ?? [] })
})

// Create a promo code that maps a friendly handle to a Paddle discount id.
export const POST = guarded(async (request: NextRequest) => {
  const admin = await getAdminUser()
  if (!admin) return err('Forbidden', 403)

  let body: {
    code?: string
    discountId?: string
    description?: string
    percentOff?: number | string | null
    expiresAt?: string | null
    maxRedemptions?: number | string | null
  }
  try {
    body = await request.json()
  } catch {
    return err('Invalid request body', 400)
  }

  const code = (body.code ?? '').trim().toUpperCase()
  const discountId = (body.discountId ?? '').trim()
  if (!/^[A-Z0-9_-]{2,40}$/.test(code)) {
    return err('Code must be 2–40 chars: letters, numbers, "-" or "_".', 400)
  }
  if (!discountId) return err('Paddle discount ID is required.', 400)

  const db = createAdminClient()
  const { error } = await db.from('promo_codes').insert({
    code,
    paddle_discount_id: discountId,
    description: (body.description ?? '').trim() || null,
    percent_off: toIntOrNull(body.percentOff),
    expires_at: body.expiresAt ? new Date(body.expiresAt).toISOString() : null,
    max_redemptions: toIntOrNull(body.maxRedemptions),
  })
  if (error) {
    if (error.code === '23505') return err('That code already exists.', 409)
    console.error('[admin/promo-codes] insert', error)
    return err('Failed to create promo code', 500)
  }
  await logAdminAction(admin.id, 'promo.create', code)
  return NextResponse.json({ ok: true, code })
})

// Toggle a code active/inactive without deleting it (preserves its stats).
export const PATCH = guarded(async (request: NextRequest) => {
  const admin = await getAdminUser()
  if (!admin) return err('Forbidden', 403)

  let body: { code?: string; isActive?: boolean }
  try {
    body = await request.json()
  } catch {
    return err('Invalid request body', 400)
  }

  const code = (body.code ?? '').trim().toUpperCase()
  if (!code || typeof body.isActive !== 'boolean') {
    return err('code and isActive are required', 400)
  }

  const db = createAdminClient()
  const { data: promo, error: readErr } = await db.from('promo_codes').select('paddle_discount_id').eq('code', code).maybeSingle()
  if (readErr) {
    console.error('[admin/promo-codes] read', readErr)
    return err('Failed to update promo code', 500)
  }
  if (!promo) return err('Promo code not found', 404)
  // On: Paddle first, or students would get a code that the checkout refuses.
  if (body.isActive && !(await switchDiscount(promo.paddle_discount_id, true))) {
    return err('Not switched on: Paddle did not accept the change.', 502)
  }
  const { error } = await db.from('promo_codes').update({ is_active: body.isActive }).eq('code', code)
  if (error) {
    console.error('[admin/promo-codes] patch', error)
    return err('Failed to update promo code', 500)
  }
  await logAdminAction(admin.id, 'promo.toggle', code, { isActive: body.isActive })
  // Off: our table first, so that nobody new gets the code even if Paddle fails.
  if (!body.isActive) {
    const done = await sharedDiscount(db, code, promo.paddle_discount_id)
      .then(shared => shared || switchDiscount(promo.paddle_discount_id, false))
      .catch(e => { console.error('[admin/promo-codes] shared discount', e); return false })
    if (!done) return NextResponse.json({ ok: true, warning: `Off on the site, but ${PADDLE_FAILED}` })
  }
  return NextResponse.json({ ok: true })
})

// Permanently delete a promo code. Past redemptions keep their log rows.
export const DELETE = guarded(async (request: NextRequest) => {
  const admin = await getAdminUser()
  if (!admin) return err('Forbidden', 403)

  let body: { code?: string }
  try {
    body = await request.json()
  } catch {
    return err('Invalid request body', 400)
  }

  const code = (body.code ?? '').trim().toUpperCase()
  if (!code) return err('Code is required', 400)

  const db = createAdminClient()
  const { data: promo, error: readErr } = await db.from('promo_codes').select('paddle_discount_id').eq('code', code).maybeSingle()
  if (readErr) {
    console.error('[admin/promo-codes] read', readErr)
    return err('Failed to delete promo code', 500)
  }
  if (!promo) return err('Promo code not found', 404)
  // Paddle first: once the row is gone, nothing here remembers the discount.
  try {
    if (!(await sharedDiscount(db, code, promo.paddle_discount_id)) && !(await switchDiscount(promo.paddle_discount_id, false))) {
      return err(`Not deleted: ${PADDLE_FAILED}`, 502)
    }
  } catch (e) {
    console.error('[admin/promo-codes] shared discount', e)
    return err('Failed to delete promo code', 500)
  }
  const { error } = await db.from('promo_codes').delete().eq('code', code)
  if (error) {
    console.error('[admin/promo-codes] delete', error)
    return err('Failed to delete promo code', 500)
  }
  await logAdminAction(admin.id, 'promo.delete', code)
  return NextResponse.json({ ok: true })
})
