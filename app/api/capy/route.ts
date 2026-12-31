import { NextRequest, NextResponse } from 'next/server'
import openai from '@/lib/openai/client'
import { fastText } from '@/lib/openai/models'
import { createAdminClient } from '@/lib/supabase/admin'
import { getApiUser, getEntitlement, unavailable, err } from '@/lib/api/helpers'
import { claimCheck, hashKey } from '@/lib/services/checkerQuota.server'
import { buildCapyPrompt } from '@/lib/capy/prompt'
import { isCapyPath } from '@/lib/capy/pages'
import { reportError } from '@/lib/monitoring/report.server'

export const runtime = 'nodejs'

// Capy, the site guide in the cabinet. The browser sends the chat so far; the
// answer is a few sentences and up to three pages of the site to open.

// Questions a day. Counted in the checker's counter table, not in ai_usage:
// that table only takes the features on its CHECK list, and 'capy' is not there.
const DAILY_FREE = 15
const DAILY_PRO = 60
const MAX_TURNS = 8
const MAX_QUESTION = 500
const MAX_OLD_TURN = 1000
const MAX_REPLY = 1200
const MAX_PAGES = 3
const MAX_NAME = 40

type Turn = { role: 'user' | 'assistant'; content: string }

const isTurn = (m: unknown): m is Turn => {
  const t = m as Partial<Turn> | null
  return typeof t === 'object' && t !== null && (t.role === 'user' || t.role === 'assistant') && typeof t.content === 'string'
}

// A cut through the middle of an emoji leaves half a character, which is not valid text.
const cut = (text: string, max: number) =>
  text.length <= max ? text : text.slice(0, max).replace(/[\uD800-\uDBFF]$/, '')

export async function POST(request: NextRequest) {
  const user = await getApiUser()
  if (!user) return err('Unauthorized', 401)

  let body: { messages?: unknown; lang?: unknown } | null
  try {
    body = await request.json()
  } catch {
    return err('Invalid request body', 400)
  }
  if (!Array.isArray(body?.messages)) return err('messages are required', 400)

  // The whole chat comes from the browser, so any turn can be forged. Only the
  // two chat roles with plain text pass, and each turn is rebuilt from those two
  // fields: a 'system' turn or tool calls must never reach the model.
  const turns: Turn[] = body.messages.filter(isTurn).slice(-MAX_TURNS)
  const question = turns[turns.length - 1]
  if (question?.role !== 'user' || !question.content.trim()) return err('A question is required', 400)
  if (question.content.length > MAX_QUESTION) return err('The question is too long.', 413)
  const history: Turn[] = turns.map((t, i) => ({
    role: t.role,
    content: i < turns.length - 1 ? cut(t.content, MAX_OLD_TURN) : t.content,
  }))

  const admin = createAdminClient()
  const [plan, { data: profile }] = await Promise.all([
    getEntitlement(user.id).catch(e => { console.error('[capy] plan', e); return null }),
    admin.from('profiles').select('full_name').eq('id', user.id).maybeSingle<{ full_name: string | null }>(),
  ])
  // Without the plan Capy would tell a paying student that pages are closed.
  if (!plan) return unavailable()
  const { subscribed, locked } = plan
  // The name is the student's own text and goes into the prompt: one word, kept short.
  const name = cut(profile?.full_name?.trim().split(/\s+/)[0] ?? '', MAX_NAME)

  const claim = await claimCheck(
    admin,
    hashKey(`capy:${user.id}`),
    new Date().toISOString().slice(0, 10),
    subscribed ? DAILY_PRO : DAILY_FREE,
  )
  // 429, not 403: the browser takes 403 for "subscription required" and opens the paywall.
  if (claim.status === 'limit') return NextResponse.json({ error: 'limit' }, { status: 429 })
  if (claim.status === 'unavailable') return err('Capy is busy. Please try again in a moment.', 503)

  // An answer from the model is paid for even when it is unusable. Giving the use
  // back then would let someone provoke bad answers without end at our expense.
  let answered = false
  try {
    const completion = await openai.chat.completions.create({
      // Room for four sentences in Kazakh or Kyrgyz, which take about twice the tokens
      // of English: an answer cut in the middle is broken JSON.
      ...fastText(700, 0.4),
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: buildCapyPrompt({ name, lang: body.lang, subscribed, locked }) },
        ...history,
      ],
    }, { timeout: 30_000, maxRetries: 1 })
    answered = true

    const answer = JSON.parse(completion.choices[0]?.message?.content ?? '') as { reply?: unknown; pages?: unknown } | null
    const reply = typeof answer?.reply === 'string' ? answer.reply.trim() : ''
    if (!reply) throw new Error('Capy: the model returned no reply')
    // Only pages from our own list become buttons, whatever the model wrote.
    const pages = Array.isArray(answer?.pages)
      ? [...new Set(answer.pages.filter(isCapyPath))].slice(0, MAX_PAGES)
      : []

    return NextResponse.json({ reply: cut(reply, MAX_REPLY), pages })
  } catch (e) {
    if (!answered) await claim.release()
    await reportError('capy failed', e)
    return err('Capy could not answer. Please try again.', 500)
  }
}
