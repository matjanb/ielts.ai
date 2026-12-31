import { NextRequest, NextResponse } from 'next/server'
import openai from '@/lib/openai/client'
import { fastText } from '@/lib/openai/models'
import { getApiUser, reserveAiUsage, err, guarded } from '@/lib/api/helpers'
import { reportError } from '@/lib/monitoring/report.server'

export const POST = guarded(async (request: NextRequest) => {
  const user = await getApiUser()
  if (!user) return err('Unauthorized', 401)

  let body: {
    question_text: string
    correct_answer: string
    user_answer: string
    passage_text?: string
  }
  try {
    body = await request.json()
  } catch {
    return err('Invalid request body', 400)
  }

  const { question_text, correct_answer, user_answer, passage_text } = body
  // An array has a length too, and could carry any amount of text.
  if ([question_text, correct_answer, user_answer ?? '', passage_text ?? ''].some(v => typeof v !== 'string')) return err('Invalid request body', 400)
  if (!question_text.trim() || !correct_answer) {
    return err('question_text and correct_answer are required', 400)
  }
  // Upper bounds — passage is the only large field; the rest are short answers.
  if (
    question_text.length > 2000 ||
    correct_answer.length > 2000 ||
    (user_answer?.length ?? 0) > 2000 ||
    (passage_text?.length ?? 0) > 12000
  ) {
    return err('Input is too long.', 413)
  }

  const gate = await reserveAiUsage(user.id, 'test_explanation')
  if (gate.error) return gate.error

  try {
    const completion = await openai.chat.completions.create({
      ...fastText(400, 0.3),
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `You are an IELTS expert tutor. Explain why the correct answer is correct and help the student understand their mistake.
Be concise, clear, and constructive. Return ONLY valid JSON.`,
        },
        {
          role: 'user',
          content: `${passage_text ? `Passage:\n${passage_text}\n\n` : ''}Question: ${question_text}

Correct answer: ${correct_answer}
Student's answer: ${user_answer || '(no answer given)'}

Return JSON:
{
  "explanation": "<2–3 sentence explanation of why the correct answer is right, with reference to the passage if applicable>",
  "tip": "<one practical strategy tip for answering similar questions in future>"
}`,
        },
      ],
    })

    const raw = completion.choices[0]?.message?.content ?? '{}'
    const result = JSON.parse(raw) as { explanation: string; tip: string }

    return NextResponse.json(result)
  } catch (e) {
    await gate.release()
    await reportError('answer explanation failed', e)
    return err('Failed to generate explanation. Please try again.', 500)
  }
})
