import { NextRequest, NextResponse } from 'next/server'
import { secretMatches } from '@/lib/security'
import { createAdminClient } from '@/lib/supabase/admin'
import { runDailyDigest } from '@/lib/agent/digest.server'
import { deleteOldGuestEssays } from '@/lib/services/guestEssays.server'
import { endOldCalls } from '@/lib/openai/liveCalls.server'
import { reportError } from '@/lib/monitoring/report.server'

export const runtime = 'nodejs'
// One cheap completion per user, small concurrent batches; 200-user cap fits.
export const maxDuration = 300

// Evening coach digest, fired by Vercel cron (vercel.json, 15:00 UTC = 20:00
// Almaty). Auth: cron requests carry `Authorization: Bearer ${CRON_SECRET}`.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret || !secretMatches(req.headers.get('authorization'), `Bearer ${secret}`)) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }
  // A day before they are due: the next run comes only tomorrow.
  await deleteOldGuestEssays(1)
  await endOldCalls()
  try {
    const stats = await runDailyDigest(createAdminClient())
    console.log('[agent/digest]', stats)
    if (stats.error) await reportError('evening digest: some students got none', new Error(`${stats.error} of ${stats.users}`))
    return NextResponse.json({ ok: true, ...stats })
  } catch (e) {
    await reportError('evening digest failed', e)
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
