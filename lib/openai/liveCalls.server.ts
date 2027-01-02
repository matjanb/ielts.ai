import 'server-only'
import openai from '@/lib/openai/client'
import { createAdminClient } from '@/lib/supabase/admin'
import { reportError } from '@/lib/monitoring/report.server'

// The sound of a voice call goes from the browser straight to OpenAI, so the page's
// own clock is the only one: a script could keep a call open for an hour. Every call
// is therefore written down with the time it must end, and the server hangs it up.

/** Longest call in minutes. The pages end theirs two minutes earlier. */
export const CALL_MINUTES = { speaking: 30, coach: 30, bro: 12 } as const

/** Writes the new call down and ends the student's other ones: one call at a time. */
export async function rememberCall(userId: string, kind: keyof typeof CALL_MINUTES, answer: Response): Promise<void> {
  const id = answer.headers.get('location')?.split('/').pop()
  if (!id) { await reportError('voice: OpenAI named no call, its length is not limited', new Error(kind)); return }
  const db = createAdminClient()
  const { error } = await db.from('live_calls').insert({ call_id: id, user_id: userId, ends_at: new Date(Date.now() + CALL_MINUTES[kind] * 60_000).toISOString() })
  // Read after the write: of two calls that start together, at least one sees the other.
  const others = await db.from('live_calls').select('call_id').eq('user_id', userId).neq('call_id', id)
  if (others.error ?? error) await reportError('voice: a call was not written down', others.error ?? error)
  await hangUp((others.data ?? []).map(c => c.call_id))
}

/** Ends the calls whose time is over. Returns how many. */
export async function endOldCalls(): Promise<number> {
  const { data, error } = await createAdminClient().from('live_calls').select('call_id').lt('ends_at', new Date().toISOString())
    .order('ends_at', { ascending: false }).limit(50)   // the newest first: those may still be running
  if (error) { await reportError('voice: old calls not read', error); return 0 }
  await hangUp(data.map(c => c.call_id))
  return data.length
}

async function hangUp(ids: string[]): Promise<void> {
  const db = createAdminClient()
  await Promise.all(ids.map(async id => {
    try {
      await openai.realtime.calls.hangup(id, { timeout: 8_000, maxRetries: 1 })
    } catch (e) {
      // 404: the call is over already, which is the usual case.
      if ((e as { status?: number }).status !== 404) { await reportError('voice: a call was not ended', e); return }
    }
    const { error } = await db.from('live_calls').delete().eq('call_id', id)
    if (error) console.error('[live calls] not deleted', error.message)
  }))
}
