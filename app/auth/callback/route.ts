import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse, type NextRequest } from 'next/server'
import { safeNextPath } from '@/lib/security'
import { attributeReferral } from '@/lib/services/referral.server'
import { attributeUtm } from '@/lib/analytics/track.server'
import { claimGuestEssays } from '@/lib/services/guestEssays.server'

function getOrigin(request: NextRequest): string {
  // On Vercel (and any reverse-proxy), the public-facing host is in x-forwarded-host.
  // Fall back to the raw URL origin in local dev where there is no proxy.
  const forwardedHost = request.headers.get('x-forwarded-host')
  if (forwardedHost) {
    const proto = request.headers.get('x-forwarded-proto') ?? 'https'
    return `${proto}://${forwardedHost}`
  }
  return new URL(request.url).origin
}


export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const origin = getOrigin(request)

  // OAuth providers can redirect back with an error instead of a code
  const oauthError = searchParams.get('error')
  const oauthErrorDescription = searchParams.get('error_description')
  if (oauthError) {
    console.error('[auth/callback] OAuth provider error:', oauthError, oauthErrorDescription)
    // "Cancel" on Google's page is a choice, not an error.
    const code = searchParams.get('error_code')
    const cancelled = oauthError === 'access_denied' && !code
    return NextResponse.redirect(`${origin}/login${cancelled ? '' : code === 'otp_expired' ? '?error=link' : '?error=auth_error'}`)
  }

  const code = searchParams.get('code')

  if (!code) {
    console.error('[auth/callback] No code in callback — redirecting to login')
    return NextResponse.redirect(`${origin}/login?error=no_code`)
  }

  try {
    const cookieStore = await cookies()
    const next = safeNextPath(searchParams.get('next') ?? cookieStore.get('after_login')?.value)
    cookieStore.delete({ name: 'after_login', path: '/auth' })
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

    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) {
      console.error('[auth/callback] exchangeCodeForSession error:', error.message, error)
      return NextResponse.redirect(`${origin}/login?error=auth_error`)
    }

    // Referral attribution (first-touch). Covers email-confirm and OAuth — the
    // email-without-confirmation path attributes via /api/referral/claim instead.
    {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) { await attributeReferral(user.id); await attributeUtm(user.id); await claimGuestEssays(user.id) }
    }

    return NextResponse.redirect(`${origin}${next}`)
  } catch (err) {
    console.error('[auth/callback] Unexpected error:', err)
    return NextResponse.redirect(`${origin}/login?error=auth_error`)
  }
}
