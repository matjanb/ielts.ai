import { NextRequest, NextResponse } from 'next/server'
import openai from '@/lib/openai/client'
import { getApiUser, err, guarded } from '@/lib/api/helpers'
import { reportError } from '@/lib/monitoring/report.server'
import { rememberCall } from '@/lib/openai/liveCalls.server'
import { MODELS } from '@/lib/openai/models'
import { takeBroRound } from '@/lib/bro/access.server'
import { broInstructions, LANG_NAME, REACT_TOOL } from '@/lib/bro/persona'
import type { BroLang } from '@/lib/bro/words'

// The full-size voice model: the mini one gives answers away and mixes up words.
const MODEL = 'gpt-realtime-2.1'

/** Opens Bro's voice call: the browser's WebRTC offer in, OpenAI's answer out. */
export const POST = guarded(async (request: NextRequest) => {
  const user = await getApiUser()
  if (!user) return err('Unauthorized', 401)

  const body = await request.json().catch(() => null) as { sdp?: unknown; lang?: unknown; spicy?: unknown } | null
  if (typeof body?.sdp !== 'string' || !body.sdp.includes('v=')) return err('Missing SDP offer', 400)
  const lang: BroLang = typeof body.lang === 'string' && Object.hasOwn(LANG_NAME, body.lang) ? body.lang as BroLang : 'en'

  const round = await takeBroRound(user.id)
  if (round.error) return round.error

  try {
    const secret = await openai.realtime.clientSecrets.create({
      expires_after: { anchor: 'created_at', seconds: 60 },
      session: {
        type: 'realtime',
        model: MODEL,
        reasoning: { effort: 'low' },
        instructions: broInstructions(lang, body.spicy === true),
        output_modalities: ['audio'],
        tools: [REACT_TOOL],
        audio: {
          input: {
            transcription: { model: MODELS.liveTranscribe },
            noise_reduction: { type: 'near_field' },
            // The page asks for every reply itself: first the verdict, then the line.
            turn_detection: {
              type: 'server_vad', threshold: 0.6, prefix_padding_ms: 300, silence_duration_ms: 700,
              create_response: false, interrupt_response: false,
            },
          },
          output: { voice: 'verse' },
        },
      },
    })

    const answer = await fetch(`https://api.openai.com/v1/realtime/calls?model=${encodeURIComponent(MODEL)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret.value}`, 'Content-Type': 'application/sdp' },
      body: body.sdp,
    })
    if (!answer.ok) {
      await round.release()
      await reportError('bro: live voice refused the call', { status: answer.status, message: await answer.text() })
      return err('Could not connect. Please try again.', 502)
    }

    await rememberCall(user.id, 'bro', answer)
    return new NextResponse(await answer.text(), {
      headers: { 'Content-Type': 'application/sdp', 'Cache-Control': 'no-store' },
    })
  } catch (e) {
    await round.release()
    await reportError('bro: live voice did not start', e)
    return err('Could not connect. Please try again.', 500)
  }
})
