import { NextRequest, NextResponse } from 'next/server'
import openai from '@/lib/openai/client'
import { MODELS } from '@/lib/openai/models'
import { getApiUser, reserveAiUsage, err, guarded } from '@/lib/api/helpers'
import { fluencyFromRecording } from '@/lib/ielts/fluency'
import { measureSpeech } from '@/lib/audio/wavSpeech'
import { reportError } from '@/lib/monitoring/report.server'

export const maxDuration = 150

// Transcribes the candidate's recording and derives objective fluency signals:
// the words come from the model, the pauses from the sound itself.
//
// The language is pinned to English: IELTS Speaking is taken in English, and
// without the hint short answers were transcribed in Cyrillic. Someone genuinely
// speaking another language is caught at grading, where an audio model listens.
export const POST = guarded(async (request: NextRequest) => {
  const user = await getApiUser()
  if (!user) return err('Unauthorized', 401)

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return err('Invalid form data', 400)
  }

  const audio = form.get('audio')
  if (!(audio instanceof File) || audio.size === 0) {
    return err('audio file is required', 400)
  }
  if (audio.size > 25 * 1024 * 1024) {
    return err('Recording is too large (max 25MB).', 413)
  }

  const gate = await reserveAiUsage(user.id, 'transcribe')
  if (gate.error) return gate.error

  try {
    const timing = measureSpeech(Buffer.from(await audio.arrayBuffer()))
    // Nobody spoke: don't ask the model, it invents words for silent clips. The
    // empty metrics (null timing) let the grader use the per-turn ones instead.
    if (timing && timing.span_ms < 400) {
      return NextResponse.json({ transcript: '', ...fluencyFromRecording(null, 0) })
    }

    const { text } = await openai.audio.transcriptions.create({
      file: audio,
      model: MODELS.transcribe,
      languages: ['en'],
    })
    const transcript = text.trim()
    const words = transcript ? transcript.split(/\s+/).length : 0

    return NextResponse.json({ transcript, ...fluencyFromRecording(words ? timing : null, words) })
  } catch (e) {
    await gate.release()
    await reportError('speaking: transcription failed', e)
    return err('Transcription failed. Please try again.', 500)
  }
})
