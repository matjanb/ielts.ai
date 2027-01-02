import 'server-only'
import type { createAdminClient } from '@/lib/supabase/admin'
import { accuracyByType, type AnswerRow, type TypeAccuracy } from '@/lib/utils/subskills'

// How well the student answers each question type. The database has no links
// between answers, questions and tests, so it takes several reads in a row.

const TESTS = 25   // the newest per skill: the database returns 1000 answers at most
const CHUNK = 150  // ids that fit into one address

type Db = ReturnType<typeof createAdminClient>
const chunks = <T,>(list: T[]) => Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) => list.slice(i * CHUNK, (i + 1) * CHUNK))

async function answersOf(db: Db, attemptIds: string[]): Promise<AnswerRow[]> {
  if (!attemptIds.length) return []
  const { data: answers, error } = await db.from('user_answers').select('question_id, is_correct').in('attempt_id', attemptIds)
  if (error) throw error
  const parts = await Promise.all(chunks([...new Set(answers.map(a => a.question_id))]).map(ids =>
    db.from('questions').select('id, question_type, question_subtype').in('id', ids)))
  const types = new Map<string, NonNullable<AnswerRow['questions']>>()
  for (const { data, error: failed } of parts) {
    if (failed) throw failed
    for (const q of data) types.set(q.id, q)
  }
  return answers.map(a => ({ is_correct: a.is_correct, questions: types.get(a.question_id) ?? null }))
}

/** Weakest type first. Throws when the answers cannot be read. */
export async function typeAccuracy(db: Db, userId: string): Promise<Record<'reading' | 'listening', TypeAccuracy[]>> {
  const [tests, attempts] = await Promise.all([
    db.from('tests').select('id, type').in('type', ['reading', 'listening']),
    db.from('user_attempts').select('id, test_id').eq('user_id', userId).not('completed_at', 'is', null)
      .order('completed_at', { ascending: false }).limit(300),
  ])
  if (tests.error) throw tests.error
  if (attempts.error) throw attempts.error
  const typeOf = new Map(tests.data.map(t => [t.id, t.type]))
  const newest = (type: string) => attempts.data.filter(a => typeOf.get(a.test_id) === type).slice(0, TESTS).map(a => a.id)
  const [reading, listening] = await Promise.all([answersOf(db, newest('reading')), answersOf(db, newest('listening'))])
  return { reading: accuracyByType(reading), listening: accuracyByType(listening) }
}
