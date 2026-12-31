import { NextResponse } from 'next/server'
import { getApiUser, guarded } from '@/lib/api/helpers'
import { claimGuestEssays } from '@/lib/services/guestEssays.server'

export const runtime = 'nodejs'

// For a sign-in with a password, which has no server step of its own.
// Moves the essays this browser checked as a guest; 0 when there are none.
export const POST = guarded(async () => {
  const user = await getApiUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  return NextResponse.json({ moved: await claimGuestEssays(user.id) })
})
