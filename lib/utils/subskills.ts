// Accuracy by question type, from rows of the shape the database returns.

export interface AnswerRow {
  is_correct: boolean | null
  questions: { question_type: string; question_subtype: string | null } | null
}

export interface TypeAccuracy { type: string; correct: number; total: number; accuracy: number }

/** Weakest type first. `skip` holds types that cannot be practised on their own. */
export function accuracyByType(rows: AnswerRow[], skip: ReadonlySet<string> = new Set()): TypeAccuracy[] {
  const buckets = new Map<string, { correct: number; total: number }>()
  for (const { is_correct, questions: q } of rows) {
    // The finer subtype (Listening) when there is one.
    const type = q?.question_subtype ?? q?.question_type
    if (!type || skip.has(type)) continue
    const b = buckets.get(type) ?? { correct: 0, total: 0 }
    b.total++
    if (is_correct) b.correct++
    buckets.set(type, b)
  }
  return [...buckets].map(([type, b]) => ({ type, ...b, accuracy: b.correct / b.total }))
    .sort((a, b) => a.accuracy - b.accuracy)
}
