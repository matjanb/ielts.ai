import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { err, getApiUser, guarded } from '@/lib/api/helpers'
import { gradeWriting } from '@/lib/ielts/writingGrader.server'
import { sendUpsell } from '@/lib/agent/upsell.server'
import { claimCheck, clientIp, hashKey, mayGiveBack, type Claim } from '@/lib/services/checkerQuota.server'
import { reportError } from '@/lib/monitoring/report.server'
import { keepGuestEssay } from '@/lib/services/guestEssays.server'
import { countWords } from '@/lib/ielts/wordCount'

export const runtime = 'nodejs'
export const maxDuration = 150

// Anonymous essay checks allowed per IP per day before we push them to sign up.
const DAILY_LIMIT = 2
// Signed-in users (onboarding aha flow) get a small lifetime pool of lean checks
// instead — short feedback, and it must never die on shared mobile-carrier IPs.
const USER_LIFETIME_LIMIT = 5
// Extra checks granted while the Telegram bot is linked (onboarding bonus).
const TELEGRAM_BONUS_CHECKS = 2
// The counter table is keyed by day; a fixed day makes a lifetime counter.
const LIFETIME_DAY = '1970-01-01'
const MAX_WORDS = 500
const MAX_CHARS = 6000
const MIN_WORDS_ESSAY = 50
// Mini diagnostic (a few sentences typed on a phone) — the whole point is a low bar.
const MIN_WORDS_MINI = 30


// Turnstile check: skipped entirely when no secret is configured (dev), and
// REQUIRED once it is — a missing token used to be allowed "in case the widget
// didn't load", which meant any script could skip the captcha by simply not
// sending a token. The CSP explicitly allows challenges.cloudflare.com, so a
// real browser always gets a token.
async function verifyCaptcha(token: string | undefined, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return true // not configured → skip (dev)
  if (!token) return false
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(10_000),
    })
    const data = (await res.json()) as { success?: boolean }
    return data.success === true
  } catch {
    return false
  }
}

export const POST = guarded(async (request: NextRequest) => {
  let body: { content?: string; taskType?: string; turnstileToken?: string; mode?: string; prompt?: string }
  try {
    body = await request.json()
  } catch {
    return err('Invalid request body', 400)
  }

  const taskType = body.taskType === '1' ? '1' : body.taskType === '2' ? '2' : null
  const mode = body.mode === 'mini' ? 'mini' : 'essay'
  let content = (body.content ?? '').trim()
  if (!content || !taskType) return err('content and taskType are required', 400)

  const minWords = mode === 'mini' ? MIN_WORDS_MINI : MIN_WORDS_ESSAY
  const wordCount = countWords(content)
  if (wordCount < minWords) return err(`Please write at least ${minWords} words.`, 400)

  // Hard truncate server-side (defense in depth) before the model sees it.
  // Every piece of text counts here, not only real words, so filler can't get around it.
  const pieces = content.split(/\s+/)
  if (pieces.length > MAX_WORDS) content = pieces.slice(0, MAX_WORDS).join(' ')
  if (content.length > MAX_CHARS) content = content.slice(0, MAX_CHARS)

  const ip = clientIp(request.headers)
  const admin = createAdminClient()
  const user = await getApiUser()
  let claim: Claim

  if (user) {
    // Signed-in (onboarding aha / repeat checks): no captcha, no IP limit —
    // mobile carrier NAT shares IPs across whole cohorts. Small lifetime pool;
    // linking the Telegram bot earns +2 (the onboarding connect bonus).
    const { data: tgLink } = await admin
      .from('telegram_links')
      .select('telegram_chat_id')
      .eq('user_id', user.id)
      .maybeSingle()
    const limit = USER_LIFETIME_LIMIT + (tgLink?.telegram_chat_id ? TELEGRAM_BONUS_CHECKS : 0)
    claim = await claimCheck(admin, hashKey(`user:${user.id}`), LIFETIME_DAY, limit)
    if (claim.status === 'limit') {
      // Highest-intent refusal there is: they wanted one more check.
      try {
        await sendUpsell(admin, { userId: user.id, kind: 'checker_limit' })
      } catch (e) {
        console.error('[checker/grade] upsell:', e)
      }
      return NextResponse.json(
        { error: 'limit', message: 'Quick checks are used up — submit a full essay in Writing for complete feedback.' },
        { status: 429 },
      )
    }
  } else {
    if (!(await verifyCaptcha(body.turnstileToken, ip))) {
      return err('Captcha verification failed. Please try again.', 403)
    }

    claim = await claimCheck(admin, hashKey(ip), new Date().toISOString().slice(0, 10), DAILY_LIMIT)
    if (claim.status === 'limit') {
      return NextResponse.json(
        { error: 'limit', message: "You've used your free checks for today. Sign up free to keep checking." },
        { status: 429 },
      )
    }
  }
  if (claim.status === 'unavailable') return err('The checker is busy. Please try again in a moment.', 503)

  const taskPrompt = (body.prompt ?? '').trim().slice(0, 500) ||
    `(Task ${taskType} question not provided — assess the response on its own merits.)`

  try {
    // The grader treats the text strictly as data (injection-safe).
    const { scored, feedback } = await gradeWriting({
      content,
      taskType,
      prompt: taskPrompt,
      // Teaser tier: trimmed output.
      lean: true,
      diagnostic: mode === 'mini',
    })

    const essay = {
      task_type:            taskType,
      prompt:               taskPrompt,
      content,
      word_count:           wordCount,
      band_score:           scored.band_score,
      task_achievement:     scored.task_achievement,
      coherence_cohesion:   scored.coherence_cohesion,
      lexical_resource:     scored.lexical_resource,
      grammatical_accuracy: scored.grammatical_accuracy,
      ai_feedback:          JSON.stringify(feedback),
    }
    let kept = false
    if (user) {
      // Seed the user's history so the aha check shows up in Writing later.
      const { error: saveErr } = await admin.from('writing_submissions').insert({ user_id: user.id, ...essay })
      if (saveErr) await reportError('checker: essay not saved', saveErr)
    } else {
      // The full feedback is promised after sign-up: it waits for the new account.
      kept = await keepGuestEssay(essay)
    }

    // Anonymous teaser: overall + criteria bands + a couple of issues WITHOUT the
    // fixes (full feedback is gated behind signup). Signed-in users already
    // converted — they get the fixes and the next-band tip.
    return NextResponse.json({
      band: scored.band_score,
      criteria: {
        task: scored.task_achievement,
        coherence: scored.coherence_cohesion,
        lexical: scored.lexical_resource,
        grammar: scored.grammatical_accuracy,
      },
      teaserIssues: feedback.corrections.slice(0, 3).map(c =>
        user ? { quote: c.quote, issue: c.issue, fix: c.fix } : { quote: c.quote, issue: c.issue }),
      totalIssues: feedback.corrections.length,
      ...(user ? { nextBandTip: feedback.next_band_tip } : { kept }),
      wordCount,
    })
  } catch (e) {
    if (await mayGiveBack(admin, user?.id ?? ip)) await claim.release()
    await reportError('checker: grading failed', e)
    return err('Could not analyse the essay. Please try again.', 500)
  }
})
