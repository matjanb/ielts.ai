import type { Question } from '@/lib/types/database'
import { isAnswerCorrect } from './answerChecking'
import { groupQuestions } from './multiSelect'

type ChoiceRow = Pick<Question, 'id' | 'section_id' | 'question_number' | 'question_type' | 'question_text' | 'options' | 'correct_answer'>

/** Marks for the rows of "choose N letters" blocks; other questions are not in the map. */
export function gradeChoiceGroups(questions: ChoiceRow[], answers: Record<string, unknown>): Map<string, boolean> {
  const marks = new Map<string, boolean>()
  for (const sectionId of new Set(questions.map(q => q.section_id))) {
    const rows = questions.filter(q => q.section_id === sectionId).sort((a, b) => a.question_number - b.question_number)
    for (const item of groupQuestions(rows)) {
      if (item.kind !== 'multi') continue
      // Each key can be used once, so repeating one right letter earns one mark.
      const left = item.questions.map(q => q.correct_answer ?? '')
      for (const q of item.questions) {
        const pick = answers[q.id]
        const hit = typeof pick === 'string' && pick ? left.findIndex(key => isAnswerCorrect(pick, key)) : -1
        if (hit >= 0) left.splice(hit, 1)
        marks.set(q.id, hit >= 0)
      }
    }
  }
  return marks
}
