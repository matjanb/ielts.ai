import { UUID_RE } from '@/lib/utils/uuid'
import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getApiUser, reserveAiUsage, err, guarded } from '@/lib/api/helpers'
import { gradeWriting } from '@/lib/ielts/writingGrader.server'
import { reportError } from '@/lib/monitoring/report.server'
import { countWords } from '@/lib/ielts/wordCount'

export const maxDuration = 300

export const POST = guarded(async (request: NextRequest) => {
  const user = await getApiUser()
  if (!user) return err('Unauthorized', 401)

  let body: { content: string; task_type: '1' | '2'; prompt: string; mock?: boolean; mockId?: string }
  try {
    body = await request.json()
  } catch {
    return err('Invalid request body', 400)
  }

  const { content, task_type, prompt } = body
  if (!content?.trim() || !task_type || !prompt?.trim()) {
    return err('content, task_type, and prompt are required', 400)
  }
  // Upper bounds: a real essay is well under this. Caps token cost and blocks
  // oversized payloads from running up the OpenAI bill or timing out.
  if (content.length > 8000) return err('Response is too long (max ~8000 characters).', 413)
  if (prompt.length > 3000)  return err('Prompt is too long (max 3000 characters).', 413)

  if (task_type !== '1' && task_type !== '2') return err('Invalid task_type', 400)
  const wordCount = countWords(content)
  // In a mock a short essay is still marked: the exam doesn't send it back. Twenty
  // words or fewer is band 1 by the IELTS rules, so it never gets here.
  if (wordCount < (body.mock === true ? 21 : 50)) {
    return err('Response is too short to evaluate', 400)
  }

  const gate = await reserveAiUsage(user.id, 'writing')
  if (gate.error) return gate.error

  try {
    const admin = createAdminClient()

    // Task 1 figures of our own tests come with a description for the examiner.
    // It is kept in `correct_answer`, a column the browser cannot read.
    let reference: string | null = null
    if (task_type === '1') {
      const { data } = await admin.from('questions')
        .select('correct_answer').eq('question_type', 'essay').eq('question_text', prompt).limit(1).maybeSingle()
      reference = data?.correct_answer ?? null
    }

    const { scored, feedback } = await gradeWriting({ content, taskType: task_type, prompt, reference })

    const row = {
      user_id:     user.id,
      task_type,
      prompt,
      content,
      word_count:  wordCount,
      ...scored,
      ai_feedback: JSON.stringify(feedback),
    }
    const save = () => admin.from('writing_submissions').insert(row).select('id').single()
    let { data: submission, error: saveErr } = await save()
    if (saveErr) ({ data: submission, error: saveErr } = await save())
    // The grade is already paid for, so the user still gets it; we get the alert.
    if (saveErr) await reportError('writing: essay not saved', saveErr)

    const [history, session] = await Promise.all([
      // The two tasks of a mock make one Writing band: /api/mock/overall records it,
      // which it can only do for a saved essay and a proper mock id.
      body.mock === true && submission?.id && typeof body.mockId === 'string' && UUID_RE.test(body.mockId) ? { error: null } : admin.from('band_score_history').insert({
        user_id:   user.id,
        skill:     'writing',
        score:     scored.band_score,
        source:    'writing_submission',
        source_id: submission?.id ?? null,
      }),
      admin.from('study_sessions').insert({
        user_id:          user.id,
        skill:            'writing',
        activity_type:    'practice',
        duration_minutes: Math.max(5, Math.round(wordCount / 25)),
      }),
    ])
    const statsErr = history.error ?? session.error
    if (statsErr) await reportError('writing: progress not saved', statsErr)

    return NextResponse.json({
      submission_id: submission?.id,
      saved: !saveErr,
      ...scored,
      feedback,
    })
  } catch (e) {
    await gate.release()
    await reportError('writing: grading failed', e)
    return err('Failed to generate feedback. Please try again.', 500)
  }
})
