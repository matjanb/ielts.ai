import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

// Called by other servers, not by a browser on our site: they authenticate with
// their own signature or secret inside the route, and send no Origin of ours.
const SERVER_TO_SERVER = ['/api/paddle/webhook', '/api/telegram/webhook', '/api/agent/digest']

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/**
 * CSRF guard for the API: a request that changes something must come from a
 * page of this same site. Browsers always send Origin on cross-site POSTs, so a
 * foreign page that tries to submit a form or fetch() to /api/... with the
 * user's cookies is refused here, before any route code runs.
 */
function crossSiteApiWrite(request: NextRequest): boolean {
  if (!UNSAFE_METHODS.has(request.method)) return false
  const { pathname } = request.nextUrl
  if (SERVER_TO_SERVER.some(p => pathname === p || pathname.startsWith(p + '/'))) return false

  const origin = request.headers.get('origin')
  if (!origin) {
    // No Origin: not a modern browser's cross-site request. Fall back to
    // Sec-Fetch-Site, which browsers set and pages cannot forge.
    return request.headers.get('sec-fetch-site') === 'cross-site'
  }
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
  try {
    return new URL(origin).host !== host
  } catch {
    return true // "null" or a malformed Origin
  }
}

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith('/api/')) {
    if (crossSiteApiWrite(request)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    return NextResponse.next()
  }
  return await updateSession(request)
}

export const config = {
  matcher: [
    '/api/:path*',
    '/((?!api/|_next/static|_next/image|favicon.ico|public/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp3)$).*)',
  ],
}
