import { NextRequest, NextResponse } from 'next/server'
import openai from '@/lib/openai/client'
import { carefulText } from '@/lib/openai/models'
import { createAdminClient } from '@/lib/supabase/admin'
import { getApiUser, canUseAiFeature, recordUsage, enforceAiLimits, err } from '@/lib/api/helpers'
import { WRITING_TASK1_RUBRIC, WRITING_TASK2_RUBRIC, EXAMINER_PERSONA } from '@/lib/ielts/rubrics'
import { clampBand, overallBand } from '@/lib/ielts/band'

export const maxDuration = 300

// Structured per-criterion assessment — the model must cite evidence for each
// band it awards, which calibrates scoring far better than "return a number".
const criterion = {
  type: 'object', additionalProperties: false,
  required: ['band', 'evidence'],
  properties: {
    band: { type: 'number', description: 'Band 1.0–9.0 in 0.5 steps for this criterion' },
    evidence: { type: 'string', description: 'Concrete evidence from the response justifying this band against the descriptor' },
  },
} as const

// One concrete error: the exact text, what's wrong, and the corrected version.
const correction = {
  type: 'object', additionalProperties: false,
  required: ['quote', 'issue', 'fix', 'type'],
  properties: {
    quote: { type: 'string', description: 'Exact phrase copied verbatim from the candidate response' },
    issue: { type: 'string', description: 'What is wrong, briefly' },
    fix: { type: 'string', description: 'The corrected or improved version of that phrase' },
    type: { type: 'string', enum: ['grammar', 'vocabulary', 'spelling', 'cohesion', 'task'] },
  },
} as const

// A task-type-specific requirement (e.g. Task 1 overview, Task 2 clear position).
const taskCheck = {
  type: 'object', additionalProperties: false,
  required: ['label', 'passed', 'note'],
  properties: {
    label: { type: 'string', description: 'The requirement being checked' },
    passed: { type: 'boolean' },
    note: { type: 'string', description: 'One short sentence of explanation' },
  },
} as const

const WRITING_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['criteria', 'overview', 'strengths', 'improvements', 'corrections', 'task_checks', 'off_topic', 'next_band_tip', 'rewritten_paragraph'],
  properties: {
    criteria: {
      type: 'object', additionalProperties: false,
      required: ['task', 'coherence', 'lexical', 'grammar'],
      properties: { task: criterion, coherence: criterion, lexical: criterion, grammar: criterion },
    },
    overview: { type: 'string', description: '2–3 sentence examiner summary referencing the descriptors' },
    strengths: { type: 'array', items: { type: 'string' } },
    improvements: { type: 'array', items: { type: 'string' }, description: 'Specific, each with a concrete example from the text' },
    corrections: { type: 'array', items: correction, description: '3–8 of the most important concrete errors, each quoting the exact text and giving the fix' },
    task_checks: { type: 'array', items: taskCheck, description: 'The task-type-specific requirements, each marked passed or not' },
    off_topic: {
      type: 'object', additionalProperties: false,
      required: ['flag', 'note'],
      properties: {
        flag: { type: 'boolean', description: 'True if the response is off-topic, or leans on memorised/template chunks not answering THIS prompt' },
        note: { type: 'string', description: 'Brief explanation; empty string if not flagged' },
      },
    },
    next_band_tip: { type: 'string', description: 'The single most important change to reach the next half band' },
    rewritten_paragraph: { type: 'string', description: 'A model rewrite of the opening paragraph at one band higher' },
  },
} as const

interface CriterionResult { band: number; evidence: string }
interface Correction { quote: string; issue: string; fix: string; type: string }
interface TaskCheck { label: string; passed: boolean; note: string }
interface WritingResult {
  criteria: { task: CriterionResult; coherence: CriterionResult; lexical: CriterionResult; grammar: CriterionResult }
  overview: string
  strengths: string[]
  improvements: string[]
  corrections: Correction[]
  task_checks: TaskCheck[]
  off_topic: { flag: boolean; note: string }
  next_band_tip: string
  rewritten_paragraph: string
}

export async function POST(request: NextRequest) {
  const user = await getApiUser()
  if (!user) return err('Unauthorized', 401)

  const allowed = await canUseAiFeature(user.id, 'writing')
  if (!allowed) return err('Subscription required.', 403)

  const limited = await enforceAiLimits(user.id, 'writing')
  if (limited) return limited

  let body: { content: string; task_type: '1' | '2'; prompt: string }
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

  const wordCount = content.trim().split(/\s+/).filter(Boolean).length
  const minWords = task_type === '1' ? 150 : 250
  if (wordCount < 50) {
    return err('Response is too short to evaluate', 400)
  }

  const rubric = task_type === '1' ? WRITING_TASK1_RUBRIC : WRITING_TASK2_RUBRIC
  const taskCriterionName = task_type === '1' ? 'Task Achievement' : 'Task Response'

  // Task-type-specific requirements the model must explicitly check (task_checks).
  const TASK_CHECKS = task_type === '1'
    ? `- A clear OVERVIEW of the main trends/stages is present (its absence caps Task Achievement at 5).
- Key features are reported accurately with correctly read figures/units.
- Data is grouped and compared, not listed mechanically.
- No personal opinions, causes or speculation (Task 1 reports data only).
- Appropriate paragraphing (intro/overview/body).`
    : `- A clear POSITION is stated in the introduction and maintained throughout.
- ALL parts of the question are addressed (both views + opinion, or every sub-question).
- Main ideas are developed with explanation and specific examples, not just listed.
- A conclusion restates the position.
- Logical paragraphing, one central idea per paragraph.`

  try {
    const completion = await openai.chat.completions.create({
      ...carefulText(3400),
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'ielts_writing_assessment', strict: true, schema: WRITING_SCHEMA },
      },
      messages: [
        {
          role: 'system',
          content: `${EXAMINER_PERSONA}

${rubric}

Assess this IELTS Academic Writing Task ${task_type} response.

CRITERIA: For each of the four criteria (criteria.task = ${taskCriterionName}, coherence = Coherence & Cohesion, lexical = Lexical Resource, grammar = Grammatical Range & Accuracy) award a band and cite concrete evidence from the text against the descriptor. Do not average the criteria yourself — the overall band is computed separately.

TASK CHECKS: Evaluate each of these task-specific requirements and return them in task_checks (label, passed, short note):
${TASK_CHECKS}

CORRECTIONS: Return 3–8 of the highest-impact errors in 'corrections'. Each MUST copy the exact wording from the response into 'quote', name the problem in 'issue', and give the corrected/upgraded version in 'fix'. Cover grammar, vocabulary/collocation, spelling and cohesion errors actually present — never invent text that isn't there.

OFF-TOPIC / MEMORISED: Set off_topic.flag = true if the response does not answer THIS prompt or pads with memorised template sentences that don't engage the question; explain in note. If flagged, ${taskCriterionName} MUST be 4 or lower regardless of language quality.

LENGTH: Penalise under-length responses (below ${minWords} words) on the task criterion.

ENGLISH ONLY: IELTS Writing must be written in English. If the response is wholly or mostly in another language, it CANNOT be assessed as an IELTS answer — award ${taskCriterionName} and all four criteria band 1–2, set off_topic.flag = true with a note that the response is not in English, and do NOT translate it to grade it. Writing in another language is a serious failure, never a minor issue.

Keep all feedback specific and actionable.`,
        },
        {
          role: 'user',
          content: `TASK PROMPT:
${prompt}

MINIMUM WORDS: ${minWords}. ACTUAL WORDS: ${wordCount}.

CANDIDATE RESPONSE:
${content}`,
        },
      ],
    })

    const raw = completion.choices[0]?.message?.content ?? '{}'
    const result = JSON.parse(raw) as WritingResult

    const task = clampBand(result.criteria.task.band)
    const coherence = clampBand(result.criteria.coherence.band)
    const lexical = clampBand(result.criteria.lexical.band)
    const grammar = clampBand(result.criteria.grammar.band)
    const band = overallBand([task, coherence, lexical, grammar])

    const scored = {
      band_score: band,
      task_achievement: task,
      coherence_cohesion: coherence,
      lexical_resource: lexical,
      grammatical_accuracy: grammar,
    }

    // Feedback payload keeps the keys the Writing page already renders, plus the
    // per-criterion evidence and the "next band" tip.
    const feedback = {
      overview: result.overview,
      strengths: result.strengths,
      improvements: result.improvements,
      corrections: result.corrections,
      task_checks: result.task_checks,
      off_topic: result.off_topic,
      rewritten_paragraph: result.rewritten_paragraph,
      next_band_tip: result.next_band_tip,
      criteria: result.criteria,
    }

    const admin = createAdminClient()
    const { data: submission } = await admin
      .from('writing_submissions')
      .insert({
        user_id:                user.id,
        task_type,
        prompt,
        content,
        word_count:             wordCount,
        band_score:             scored.band_score,
        task_achievement:       scored.task_achievement,
        coherence_cohesion:     scored.coherence_cohesion,
        lexical_resource:       scored.lexical_resource,
        grammatical_accuracy:   scored.grammatical_accuracy,
        ai_feedback:            JSON.stringify(feedback),
      })
      .select('id')
      .single()

    await admin.from('band_score_history').insert({
      user_id:    user.id,
      skill:      'writing',
      score:      scored.band_score,
      source:     'writing_submission',
      source_id:  submission?.id ?? null,
    })

    await admin.from('study_sessions').insert({
      user_id:          user.id,
      skill:            'writing',
      activity_type:    'practice',
      duration_minutes: Math.max(5, Math.round(wordCount / 25)),
    })

    await recordUsage(user.id, 'writing')

    return NextResponse.json({
      submission_id: submission?.id,
      ...scored,
      feedback,
    })
  } catch (e) {
    console.error('[AI writing]', e)
    return err('Failed to generate feedback. Please try again.', 500)
  }
}
