import { NextRequest, NextResponse } from 'next/server'
import { getApiUser, err, guarded } from '@/lib/api/helpers'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/**
 * Model answers (band 6.0 and 7.5) to the task of an essay the student has
 * already handed in: the request names the essay, not the task, so there is no
 * way to read them first. The test itself must also be open to this student.
 */
export const GET = guarded(async (request: NextRequest) => {
  const user = await getApiUser()
  if (!user) return err('Unauthorized', 401)

  const submissionId = request.nextUrl.searchParams.get('submission') ?? ''
  if (!UUID.test(submissionId)) return err('submission is required', 400)

  const admin = createAdminClient()
  const { data: essay, error: essayErr } = await admin
    .from('writing_submissions').select('user_id, task_type, prompt').eq('id', submissionId).maybeSingle()
  if (essayErr) return err('Failed to load the sample answers', 500)
  if (!essay || essay.user_id !== user.id) return err('Not found', 404)

  // An essay keeps the text of its task, not its id. Two tests can share a task.
  const { data: questions, error: questionErr } = await admin
    .from('questions').select('id, test_sections!inner(test_id)')
    .eq('question_type', 'essay').eq('question_text', essay.prompt).eq('options->>task_type', essay.task_type)
  if (questionErr) return err('Failed to load the sample answers', 500)

  const supabase = await createClient()
  for (const question of questions ?? []) {
    const section = question.test_sections as unknown as { test_id: string }
    const { data: open } = await supabase.rpc('can_open_test', { p_test_id: section.test_id })
    if (!open) continue
    const { data: sample, error } = await admin
      .from('writing_samples').select('low, high, points').eq('question_id', question.id).maybeSingle()
    if (error) return err('Failed to load the sample answers', 500)
    if (sample) return NextResponse.json({ sample })
  }
  return NextResponse.json({ sample: null })
})
