import { NextRequest, NextResponse } from 'next/server'
import openai from '@/lib/openai/client'
import { MODELS } from '@/lib/openai/models'
import { getApiUser, reserveAiUsage, err, guarded } from '@/lib/api/helpers'
import { reportError } from '@/lib/monitoring/report.server'
import { rememberCall } from '@/lib/openai/liveCalls.server'
import { CUE_CARDS } from '@/lib/ielts/cueCards'
import { PRACTICE_EXAMINER, mockExaminer } from '@/lib/ielts/examiner.server'

// Establishes the browser's Realtime WebRTC connection to the examiner. The
// client sends us its SDP offer; we mint a short-lived session (with the
// examiner persona baked in) and complete the SDP handshake with OpenAI
// server-side, returning the SDP answer. Proxying the handshake keeps the API
// key off the client AND avoids the browser ever calling api.openai.com
// directly (no cross-origin/preflight failures).

export const POST = guarded(async (request: NextRequest) => {
  const user = await getApiUser()
  if (!user) return err('Unauthorized', 401)

  const offerSdp = await request.text()
  if (!offerSdp || !offerSdp.includes('v=')) return err('Missing SDP offer', 400)

  // ?card=N: the mock interview with that task card. There the page keeps the
  // exam time and decides when the examiner speaks (create_response: false).
  const cardParam = request.nextUrl.searchParams.get('card')
  const card = cardParam === null ? null : Number(cardParam)
  if (card !== null && !(Number.isInteger(card) && CUE_CARDS[card])) return err('Unknown task card', 400)

  const gate = await reserveAiUsage(user.id, 'speaking_realtime')
  if (gate.error) return gate.error

  try {
    const secret = await openai.realtime.clientSecrets.create({
      expires_after: { anchor: 'created_at', seconds: 600 },
      session: {
        type: 'realtime',
        model: MODELS.realtime,
        reasoning: { effort: 'low' },
        instructions: card === null ? PRACTICE_EXAMINER : mockExaminer(card),
        output_modalities: ['audio'],
        audio: {
          input: {
            // A short prompt biases the transcript toward natural IELTS English.
            transcription: {
              model: MODELS.liveTranscribe,
              languages: ['en'],
              prompt: 'A candidate answering IELTS Speaking questions in natural English.',
            },
            // Filter background/transient noise before it reaches the VAD, so a
            // rustle or a bump doesn't register as the candidate speaking.
            noise_reduction: { type: 'near_field' },
            // Semantic VAD decides turn boundaries from speech content, so a bump
            // or rustle won't open or end a turn the way an energy threshold can.
            // Low eagerness waits up to 8s (medium: 4s) when the candidate sounds
            // unfinished. Learners pause to find words, and medium cut them off.
            turn_detection: {
              type: 'semantic_vad',
              eagerness: 'low',
              interrupt_response: false,
              create_response: card === null,
            },
          },
          output: { voice: 'sage' },
        },
      },
    })

    const sdpRes = await fetch(`https://api.openai.com/v1/realtime/calls?model=${encodeURIComponent(MODELS.realtime)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret.value}`, 'Content-Type': 'application/sdp' },
      body: offerSdp,
    })
    if (!sdpRes.ok) {
      await gate.release()
      await reportError('speaking: live examiner refused the call', { status: sdpRes.status, message: await sdpRes.text() })
      return err('Could not reach the examiner. Please try again.', 502)
    }
    const answerSdp = await sdpRes.text()
    await rememberCall(user.id, 'speaking', sdpRes)

    return new NextResponse(answerSdp, { status: 200, headers: { 'Content-Type': 'application/sdp', 'Cache-Control': 'no-store' } })
  } catch (e) {
    await gate.release()
    await reportError('speaking: live examiner did not start', e)
    return err('Could not start the live examiner. Please try again.', 500)
  }
})
