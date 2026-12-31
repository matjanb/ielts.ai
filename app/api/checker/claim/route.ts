import { NextResponse } from 'next/server'
import { getApiUser, guarded, hasActiveSubscription } from '@/lib/api/helpers'
import { claimGuestEssays, waitingGuestEssays } from '@/lib/services/guestEssays.server'
import { checksFor } from '@/lib/services/checkerQuota.server'

export const runtime = 'nodejs'

// An essay checked on /essay-checker before sign-in waits for an account. It moves
// only when the student asks for it, never by itself at sign-in: on a shared
// computer, or after somebody else's confirmation link, it would go to a stranger.

/** { waiting: n } — is there anything to offer? */
export const GET = guarded(async () => {
  if (!await getApiUser()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json({ waiting: await waitingGuestEssays() })
})

/** { ids } — the essays now in the account (writing_submissions), newest first. */
export const POST = guarded(async () => {
  const user = await getApiUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { status, ids } = await claimGuestEssays(user.id,
    await hasActiveSubscription(user.id) ? null : await checksFor(user.id))
  if (status === 'limit') return NextResponse.json({ error: 'limit' }, { status: 429 })
  if (status === 'unavailable') return NextResponse.json({ error: 'Please try again in a moment.' }, { status: 503 })
  return NextResponse.json({ ids })
})
