import { createServerClient } from '@supabase/ssr'
import { type EmailOtpType } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import { safeNextPath } from '@/lib/security'
import { attributeUtm } from '@/lib/analytics/track.server'
import { claimGuestEssays } from '@/lib/services/guestEssays.server'
import { attributeReferral } from '@/lib/services/referral.server'

function getOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get('x-forwarded-host')
  if (forwardedHost) {
    const proto = request.headers.get('x-forwarded-proto') ?? 'https'
    return `${proto}://${forwardedHost}`
  }
  return new URL(request.url).origin
}


// Email confirmation via token_hash + verifyOtp (no PKCE verifier needed, so it
// works even when the link is opened on a different device than sign-up).
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const origin = getOrigin(request)
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const next = safeNextPath(searchParams.get('next'))

  if (!tokenHash || !type) {
    return NextResponse.redirect(`${origin}/login?error=link`)
  }

  try {
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: (cookiesToSet) => {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          },
        },
      }
    )

    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
    if (error) {
      console.error('[auth/confirm] verifyOtp error:', error.message)
      // Our sign-in service failing for a moment does not make the link a dead one.
      const refused = error.status !== undefined && error.status >= 400 && error.status < 500 && error.status !== 429
      return NextResponse.redirect(`${origin}/login?error=${refused ? 'link' : 'auth_error'}`)
    }

    // Email-confirm signups never pass through /auth/callback, so referral +
    // first-touch attribution (which also emits signup_completed exactly once)
    // must happen here — this was why signup_completed undercounted 14×.
    if (type === 'signup' || type === 'email') {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) { await attributeReferral(user.id); await attributeUtm(user.id); await claimGuestEssays(user.id) }
    }

    return NextResponse.redirect(`${origin}${next}`)
  } catch (err) {
    console.error('[auth/confirm] Unexpected error:', err)
    return NextResponse.redirect(`${origin}/login?error=auth_error`)
  }
}
