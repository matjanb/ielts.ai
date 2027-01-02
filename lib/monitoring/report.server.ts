import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { adminChatIds } from '@/lib/telegram/broadcast.server'
import { sendTelegramMessage } from '@/lib/telegram/api'
import { describeError } from './describe'

// Tells the admins in Telegram when something breaks, so we hear it from the
// site and not from a user. Best-effort: it never throws.

const QUIET_MS = 30 * 60_000
const lastSent = new Map<string, number>()

/** Log a failure and alert the admins, at most once per 30 min per place (per server instance). */
export async function reportError(where: string, error: unknown): Promise<void> {
  console.error(`[${where}]`, error)
  if (process.env.NODE_ENV !== 'production') return
  const now = Date.now()
  if (now - (lastSent.get(where) ?? 0) < QUIET_MS) return
  lastSent.set(where, now)
  try {
    const chats = await adminChatIds(createAdminClient())
    const text = `⚠️ Сбой на сайте: ${where}\n${describeError(error)}`
    const sent = await Promise.all(chats.map(id => sendTelegramMessage(id, text)))
    if (!sent.some(id => id !== null)) throw new Error('Telegram delivered it to nobody')
  } catch (e) {
    lastSent.delete(where) // nobody was told, so the next failure must try again
    console.error('[reportError] alert failed', e)
  }
}
