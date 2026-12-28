import { NextRequest, NextResponse } from 'next/server'
import openai from '@/lib/openai/client'
import { gateAiRequest, recordUsage, err } from '@/lib/api/helpers'
import { MODELS } from '@/lib/openai/models'
import { fluencyFromRecording } from '@/lib/ielts/fluency'
import { measureSpeech } from '@/lib/audio/wavSpeech'

export const maxDuration = 150

// Transcribes the candidate's recording and derives objective fluency signals:
// the words come from the model, the pauses from the sound itself.
//
// The language is pinned to English: IELTS Speaking is taken in English, and
// without the hint short answers were transcribed in Cyrillic. Someone genuinely
// speaking another language is caught at grading, where an audio model listens.
export async function POST(request: NextRequest) {
  const { user, error: gate } = await gateAiRequest('transcribe')
  if (gate) return gate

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

  try {
    const timing = measureSpeech(Buffer.from(await audio.arrayBuffer()))
    // Nobody spoke: don't ask the model, it invents words for silent clips. The
    // empty metrics (null timing) let the grader use the per-turn ones instead.
    if (timing && timing.span_ms < 400) {
      await recordUsage(user.id, 'transcribe')
      return NextResponse.json({ transcript: '', ...fluencyFromRecording(null, 0) })
    }

    const { text } = await openai.audio.transcriptions.create({
      file: audio,
      model: MODELS.transcribe,
      // Newer than the types of our openai package version.
      ...({ languages: ['en'] } as object),
    })
    const transcript = text.trim()
    const words = transcript ? transcript.split(/\s+/).length : 0

    await recordUsage(user.id, 'transcribe')
    return NextResponse.json({ transcript, ...fluencyFromRecording(words ? timing : null, words) })
  } catch (e) {
    console.error('[AI transcribe]', e)
    return err('Transcription failed. Please try again.', 500)
  }
}
