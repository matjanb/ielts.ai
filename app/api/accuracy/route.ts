import { NextResponse } from 'next/server'
import { getApiUser, unavailable, err, guarded } from '@/lib/api/helpers'
import { createAdminClient } from '@/lib/supabase/admin'
import { typeAccuracy } from '@/lib/services/accuracy.server'

export const runtime = 'nodejs'

// The reads are made here, next to the database, and the browser asks only once.
export const GET = guarded(async () => {
  const user = await getApiUser()
  if (!user) return err('Unauthorized', 401)
  try {
    return NextResponse.json(await typeAccuracy(createAdminClient(), user.id))
  } catch (e) {
    console.error('[accuracy]', e)
    return unavailable()
  }
})
