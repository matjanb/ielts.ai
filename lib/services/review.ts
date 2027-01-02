import { getAttemptWithAnswers } from '@/lib/services/attempts'
import { getSectionsByTestId, getTestQuestions } from '@/lib/services/tests'
import type { TestSection } from '@/lib/types/database'
import type { Explanation, ReviewQuestion, SavedAnswer } from '@/lib/utils/mistakes'

export interface AttemptReview {
  /** As the server saved it: the numbers in the page's address can be edited. */
  score: number
  band: number
  sectionScores: Record<string, { correct: number; total: number }>
  sections: TestSection[]
  questions: ReviewQuestion[]
  answers: Record<string, SavedAnswer>
  correctAnswers: Record<string, string>
  explanations: Record<string, Explanation>
}

/**
 * A handed-in Reading or Listening test: the questions, what the student
 * answered, and the key with its explanations. The key comes from the server
 * route, which gives it only to the owner of a completed attempt.
 */
export async function loadAttemptReview(testId: string, attemptId: string): Promise<AttemptReview> {
  const [sections, { attempt, answers }, key] = await Promise.all([
    getSectionsByTestId(testId),
    getAttemptWithAnswers(attemptId),
    fetch(`/api/attempts/${encodeURIComponent(attemptId)}/results`).then(res => {
      if (!res.ok) throw new Error(`results ${res.status}`)
      return res.json()
    }),
  ])
  const sectionById = new Map(sections.map(s => [s.id, s]))
  const questions = (await getTestQuestions(sections.map(s => s.id))).map(q => {
    const s = sectionById.get(q.section_id)
    return { ...q, sectionNumber: s?.section_number ?? 0, sectionTitle: s?.title ?? '', passage: s?.instructions ?? '', audioUrl: s?.audio_url ?? null }
  })
  // The database client reports a failed read as "no rows". Every question of a
  // graded attempt has a saved answer, so an empty list means the read failed.
  if (!attempt || attempt.test_id !== testId || questions.length === 0 || answers.length === 0) throw new Error('attempt not loaded')
  return {
    score: attempt.total_score ?? 0,
    band: attempt.band_score ?? 0,
    sectionScores: (attempt.section_scores ?? {}) as AttemptReview['sectionScores'],
    sections,
    questions,
    answers: Object.fromEntries(answers.map(a => [a.question_id, a])),
    correctAnswers: key.correctAnswers ?? {},
    explanations: key.explanations ?? {},
  }
}
