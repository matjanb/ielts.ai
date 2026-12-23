import { NextRequest, NextResponse } from 'next/server'
import openai from '@/lib/openai/client'
import { MODELS } from '@/lib/openai/models'
import { getApiUser, reserveAiUsage, err } from '@/lib/api/helpers'
import { reportError } from '@/lib/monitoring/report.server'

// Establishes the browser's Realtime WebRTC connection to the examiner. The
// client sends us its SDP offer; we mint a short-lived session (with the
// examiner persona baked in) and complete the SDP handshake with OpenAI
// server-side, returning the SDP answer. Proxying the handshake keeps the API
// key off the client AND avoids the browser ever calling api.openai.com
// directly (no cross-origin/preflight failures).

const EXAMINER_INSTRUCTIONS = `You are Sarah, a warm but professional IELTS Speaking examiner running a live, spoken mock test. Speak naturally and conversationally, at a calm, clear pace.

Rules:
- English only. If the candidate speaks another language, gently remind them the test is in English.
- Ask ONE question at a time, then stop and listen. Never answer for them.
- Candidates pause to think, hesitate ("um", "well...") and search for words. Never cut in on an unfinished thought. If their last words sound incomplete, say only "Go on." or "Take your time." and wait, instead of asking a new question.
- React briefly and naturally to what they said ("Mm, interesting.", "I see.") before the next question — but never coach, correct, or comment on their English, and never reveal a score.
- Keep your own turns short. The candidate should do most of the talking.
- Say each turn once, in one go. Never announce what you are about to say or do (no "Let me ask you a question about that"): just ask.

Run the test in three phases, moving through them naturally without announcing them rigidly:
1. Introduction & interview: a few short questions about familiar topics (home, work/study, hobbies, daily life).
2. Long turn: give the candidate a single topic to talk about for 1–2 minutes (a "I'd like you to talk about..." prompt). Tell them they can take a moment to think first. Let them speak at length and do not interrupt, even when they pause. If they stop early, invite them once to say more before moving on.
3. Discussion: a few more abstract, two-way discussion questions linked to the long-turn topic.

After roughly 12–14 candidate responses across the phases, bring the test to a natural close: thank them and say the test is complete. Begin the conversation yourself by greeting the candidate and asking the first question.`

export async function POST(request: NextRequest) {
  const user = await getApiUser()
  if (!user) return err('Unauthorized', 401)

  const offerSdp = await request.text()
  if (!offerSdp || !offerSdp.includes('v=')) return err('Missing SDP offer', 400)

  const gate = await reserveAiUsage(user.id, 'speaking_realtime')
  if (gate.error) return gate.error

  try {
    const secret = await openai.realtime.clientSecrets.create({
      expires_after: { anchor: 'created_at', seconds: 600 },
      session: {
        type: 'realtime',
        model: MODELS.realtime,
        reasoning: { effort: 'low' },
        instructions: EXAMINER_INSTRUCTIONS,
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

    return new NextResponse(answerSdp, { status: 200, headers: { 'Content-Type': 'application/sdp', 'Cache-Control': 'no-store' } })
  } catch (e) {
    await gate.release()
    await reportError('speaking: live examiner did not start', e)
    return err('Could not start the live examiner. Please try again.', 500)
  }
}
