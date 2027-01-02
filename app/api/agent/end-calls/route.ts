import { NextResponse } from 'next/server'
import { guarded } from '@/lib/api/helpers'
import { endOldCalls } from '@/lib/openai/liveCalls.server'

export const runtime = 'nodejs'

// The database calls this when a voice call has run over its time (supabase/cron/end_calls.sql).
// It is open to anybody: it takes no input and ends only calls that had to end already.
export const POST = guarded(async () => NextResponse.json({ ended: await endOldCalls() }))
