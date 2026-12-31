import { NextRequest, NextResponse } from 'next/server'
import { getApiUser, err, guarded } from '@/lib/api/helpers'
import { createAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

/**
 * Returns the correct answers for a COMPLETED attempt, with the explanations
 * that are ready, and only to its owner. This is the only path through which the
 * browser ever receives correct_answer for a scored test — strictly after the
 * attempt is submitted.
 */
export const GET = guarded(async (
  _request: NextRequest,
  { params }: { params: Promise<{ attemptId: string }> },
) => {
  const user = await getApiUser()
  if (!user) return err('Unauthorized', 401)

  const { attemptId } = await params
  if (!attemptId) return err('attemptId is required', 400)

  const admin = createAdminClient()

  const { data: attempt } = await admin
    .from('user_attempts')
    .select('id, user_id, test_id, completed_at')
    .eq('id', attemptId)
    .single()

  if (!attempt || attempt.user_id !== user.id) return err('Not found', 404)
  if (!attempt.completed_at) return err('Attempt is not completed', 409)

  const { data: sections } = await admin
    .from('test_sections').select('id').eq('test_id', attempt.test_id)
  const sectionIds = (sections ?? []).map(s => s.id)
  if (sectionIds.length === 0) return NextResponse.json({ correctAnswers: {}, explanations: {} })

  const { data: questions } = await admin
    .from('questions').select('id, correct_answer').in('section_id', sectionIds)
  const { data: rows, error } = await admin
    .from('question_explanations').select('question_id, quotes, note, audio_from')
    .in('question_id', (questions ?? []).map(q => q.id))
  // The answers are useful without the explanations.
  if (error) console.error('[attempts/results] explanations', error.message)

  const correctAnswers: Record<string, string> = {}
  for (const q of questions ?? []) {
    correctAnswers[q.id] = q.correct_answer ?? ''
  }

  const explanations = Object.fromEntries((rows ?? []).map(r => [r.question_id, { quotes: r.quotes, note: r.note, audioFrom: r.audio_from }]))

  return NextResponse.json({ correctAnswers, explanations })
})
