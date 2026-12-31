/* eslint-disable @typescript-eslint/no-explicit-any */
import { createClient } from '@/lib/supabase/client'
import type { IeltsTest, TestSection, Question } from '@/lib/types/database'
import { signTestAudio } from '@/lib/services/testAudio'
import { accuracyByType, type AnswerRow } from '@/lib/utils/subskills'

function db() {
  return createClient()
}

// Every read here throws when the database fails: an empty list must mean "there
// are none", never "could not ask".

/** `null` means that there is no such test. */
export async function getTestById(testId: string): Promise<IeltsTest | null> {
  const { data, error } = await db()
    .from('tests')
    .select('*')
    .eq('id', testId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function getSectionsByTestId(testId: string): Promise<TestSection[]> {
  const { data, error } = await db()
    .from('test_sections')
    .select('*')
    .eq('test_id', testId)
    .order('section_number')
  if (error) throw error
  return signTestAudio(db(), data ?? [])
}

export async function getQuestionsBySectionIds(sectionIds: string[]): Promise<Question[]> {
  const { data, error } = await db()
    .from('questions')
    .select('*')
    .in('section_id', sectionIds)
    .order('question_number')
  if (error) throw error
  return data ?? []
}

// Columns safe to send to the browser DURING a test. Deliberately omits
// `correct_answer` so answers never reach the client before submission —
// grading happens server-side via /api/attempts/grade.
const SAFE_QUESTION_COLUMNS =
  'id, section_id, question_number, question_type, question_text, image_url, options, points, passage_text, passage_group'

/**
 * Load a test's questions WITHOUT the correct answers, for the live test UI.
 * Use this (not getQuestionsBySectionIds) anywhere a test is in progress.
 */
export async function getTestQuestions(sectionIds: string[]): Promise<Question[]> {
  if (sectionIds.length === 0) return []
  const { data, error } = await db()
    .from('questions')
    .select(SAFE_QUESTION_COLUMNS)
    .in('section_id', sectionIds)
    .order('question_number')
  if (error) throw error
  // Intentionally omits correct_answer; treated as Question for rendering.
  return (data ?? []) as Question[]
}

export async function getListeningTests(): Promise<IeltsTest[]> {
  const { data, error } = await db()
    .from('tests')
    .select('id, title, book_number, test_number, difficulty, type, created_at, is_free')
    .eq('type', 'listening')
    .order('created_at', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function getReadingTests(): Promise<IeltsTest[]> {
  const { data, error } = await db()
    .from('tests')
    .select('id, title, book_number, test_number, difficulty, type, created_at, is_free')
    .eq('type', 'reading')
    .order('created_at', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function getWritingTests(): Promise<IeltsTest[]> {
  const { data, error } = await db()
    .from('tests')
    .select('id, title, book_number, test_number, difficulty, type, created_at, is_free')
    .eq('type', 'writing')
    .order('created_at', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function getWritingPromptsForTest(testId: string): Promise<WritingPrompt[]> {
  const supabase = db()

  const { data: test, error: testError } = await supabase
    .from('tests')
    .select('id, title')
    .eq('id', testId)
    .maybeSingle()
  if (testError) throw testError
  if (!test) return []

  const { data: sections, error: sectionsError } = await supabase
    .from('test_sections')
    .select('id, test_id, section_number, title')
    .eq('test_id', testId)
    .order('section_number')
  if (sectionsError) throw sectionsError
  const sectionIds = (sections ?? []).map((s: any) => s.id)
  if (sectionIds.length === 0) return []

  const { data: questions, error: questionsError } = await supabase
    .from('questions')
    .select('section_id, question_text, options, image_url')
    .in('section_id', sectionIds)
    .eq('question_type', 'essay')
    .order('question_number')

  if (questionsError) throw questionsError
  const sectionById = new Map<string, any>((sections ?? []).map((s: any) => [s.id, s]))

  return (questions ?? []).map((q: any): WritingPrompt => {
    const opts = (q.options ?? {}) as Record<string, unknown>
    const taskType: '1' | '2' = String(opts.task_type) === '1' ? '1' : '2'
    const section = sectionById.get(q.section_id)
    return {
      taskType,
      title: section?.title ?? `Task ${taskType}`,
      text: q.question_text,
      note: typeof opts.note === 'string' ? opts.note : '',
      minutes: typeof opts.minutes === 'number' ? opts.minutes : (taskType === '1' ? 20 : 40),
      minWords: typeof opts.min_words === 'number' ? opts.min_words : (taskType === '1' ? 150 : 250),
      imageUrl: q.image_url ?? null,
    }
  })
}

export interface WritingPrompt {
  taskType: '1' | '2'
  title: string
  text: string
  note: string
  minutes: number
  minWords: number
  imageUrl: string | null
}

/**
 * Load Writing prompts from the seeded writing tests. Each task is one essay
 * question; task metadata (min words, suggested minutes, note) lives in the
 * question's `options` JSON. Returns [] if no writing test has been seeded.
 */
export async function getWritingPrompts(): Promise<WritingPrompt[]> {
  const supabase = db()

  const { data: tests, error: testsError } = await supabase
    .from('tests')
    .select('id, title')
    .eq('type', 'writing')
    .order('created_at', { ascending: true })
  if (testsError) throw testsError
  const testIds = (tests ?? []).map((t: any) => t.id)
  if (testIds.length === 0) return []

  const { data: sections, error: sectionsError } = await supabase
    .from('test_sections')
    .select('id, test_id, section_number, title')
    .in('test_id', testIds)
    .order('section_number')
  if (sectionsError) throw sectionsError
  const sectionIds = (sections ?? []).map((s: any) => s.id)
  if (sectionIds.length === 0) return []

  const { data: questions, error: questionsError } = await supabase
    .from('questions')
    .select('section_id, question_text, options, image_url')
    .in('section_id', sectionIds)
    .eq('question_type', 'essay')
    .order('question_number')

  if (questionsError) throw questionsError
  const sectionById = new Map<string, any>((sections ?? []).map((s: any) => [s.id, s]))
  const testTitleById = new Map<string, string>((tests ?? []).map((t: any) => [t.id, t.title]))

  return (questions ?? []).map((q: any): WritingPrompt => {
    const opts = (q.options ?? {}) as Record<string, unknown>
    const taskType: '1' | '2' = String(opts.task_type) === '1' ? '1' : '2'
    const section = sectionById.get(q.section_id)
    const testTitle = section ? testTitleById.get(section.test_id) ?? '' : ''
    return {
      taskType,
      title: testTitle ? `${testTitle} · ${section?.title ?? `Task ${taskType}`}` : (section?.title ?? `Task ${taskType}`),
      text: q.question_text,
      note: typeof opts.note === 'string' ? opts.note : '',
      minutes: typeof opts.minutes === 'number' ? opts.minutes : (taskType === '1' ? 20 : 40),
      minWords: typeof opts.min_words === 'number' ? opts.min_words : (taskType === '1' ? 150 : 250),
      imageUrl: q.image_url ?? null,
    }
  })
}

// Human-readable labels per DB question_type
const QTYPE_LABELS: Record<string, string> = {
  multiple_choice:   'Multiple choice',
  true_false:        'True / False / Not Given',
  matching:          'Matching',
  matching_headings: 'Matching headings',
  fill_blank:        'Sentence / form completion',
  // Granular listening subtypes (from question_subtype).
  note_completion:       'Note completion',
  form_completion:       'Form completion',
  table_completion:      'Table completion',
  summary_completion:    'Summary completion',
  sentence_completion:   'Sentence completion',
  flow_chart_completion: 'Flow-chart completion',
  map_labelling:         'Map / plan labelling',
  diagram_labelling:     'Diagram labelling',
  short_answer:          'Short answer',
}

export function questionTypeLabel(type: string): string {
  return QTYPE_LABELS[type] ?? type
}

// Types that can't be practised as standalone drills: map/diagram labelling need
// the shared map/diagram image and letter answers, which only make sense inside
// the full test. They're excluded from the weak-spots drill list.
const NON_DRILLABLE = new Set(['map_labelling', 'diagram_labelling'])

export type Difficulty = 'easy' | 'medium' | 'hard'

export interface PracticeFilters {
  /** Question types available for this skill, with how many questions exist. */
  types: { type: string; label: string; count: number }[]
  /** count[type][difficulty] — drives which difficulty chips are live per type. */
  countByTypeDifficulty: Record<string, Partial<Record<Difficulty, number>>>
}

// The available question types per skill are static content (independent of the
// user), so cache them for the session — the weak-spots block hits this on every
// hub visit, and re-fetching every listening/reading question each time is slow.
const _filtersCache = new Map<string, PracticeFilters>()

/**
 * Which question types exist for a skill — so the weak-spots list only ever
 * offers real options. Cached in memory after the first call.
 */
export async function getPracticeFilters(skill: 'listening' | 'reading'): Promise<PracticeFilters> {
  const cached = _filtersCache.get(skill)
  if (cached) return cached
  const supabase = db()

  const { data: tests, error: testsError } = await supabase.from('tests').select('id').eq('type', skill)
  if (testsError) throw testsError
  const testIds = (tests ?? []).map((t: any) => t.id)
  if (testIds.length === 0) return { types: [], countByTypeDifficulty: {} }

  const { data: sections, error: sectionsError } = await supabase
    .from('test_sections').select('id, difficulty').in('test_id', testIds)
  if (sectionsError) throw sectionsError
  const diffBySection = new Map<string, Difficulty | null>(
    (sections ?? []).map((s: any) => [s.id, s.difficulty ?? null]),
  )
  const sectionIds = (sections ?? []).map((s: any) => s.id)
  if (sectionIds.length === 0) return { types: [], countByTypeDifficulty: {} }

  // Supabase returns at most 1000 rows per request, and Reading alone has more.
  const questions: any[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('questions').select('section_id, question_type, question_subtype').in('section_id', sectionIds)
      .order('id').range(from, from + 999)
    if (error) throw error
    questions.push(...(data ?? []))
    if (!data || data.length < 1000) break
  }

  const total: Record<string, number> = {}
  const matrix: Record<string, Partial<Record<Difficulty, number>>> = {}
  for (const q of questions) {
    if (q.question_type === 'essay') continue
    // Effective type: the granular subtype (listening) when present, else the
    // coarse question_type (reading already has granular types).
    const type = q.question_subtype ?? q.question_type
    if (NON_DRILLABLE.has(type)) continue
    total[type] = (total[type] ?? 0) + 1
    const diff = diffBySection.get(q.section_id)
    if (diff) {
      matrix[type] ??= {}
      matrix[type][diff] = (matrix[type][diff] ?? 0) + 1
    }
  }

  const types = Object.entries(total)
    .map(([type, count]) => ({ type, label: questionTypeLabel(type), count }))
    .sort((a, b) => b.count - a.count)

  const result = { types, countByTypeDifficulty: matrix }
  _filtersCache.set(skill, result)
  return result
}

export interface PracticeGroup {
  sectionId: string
  title: string
  /** Reading passage body (sections store it in `instructions`). */
  passage: string | null
  audioUrl: string | null
  difficulty: Difficulty | null
  questions: Question[]
}

export interface SubskillStat { type: string; label: string; correct: number; total: number; accuracy: number }

// Asked for by the dashboard, the progress page and the daily plan, often several
// times per visit, so an answer is kept for a minute and shared while on its way.
const _subskillCache = new Map<string, { at: number; data: Promise<SubskillStat[]> }>()
const SUBSKILL_TTL = 60_000

/**
 * Accuracy per question type in the student's finished tests of a skill, weakest
 * first; [] when there are none yet. One request: the database joins the
 * answers, their questions and their tests. It returns 1000 rows at most, so
 * the newest answers (about 25 tests) are the ones that count.
 */
export function getSubskillAccuracy(userId: string, skill: 'listening' | 'reading'): Promise<SubskillStat[]> {
  const key = `${userId}:${skill}`
  const cached = _subskillCache.get(key)
  if (cached && Date.now() - cached.at < SUBSKILL_TTL) return cached.data
  const data = loadSubskillAccuracy(userId, skill)
  _subskillCache.set(key, { at: Date.now(), data })
  data.catch(() => _subskillCache.delete(key)) // a failure is not kept
  return data
}

async function loadSubskillAccuracy(userId: string, skill: 'listening' | 'reading'): Promise<SubskillStat[]> {
  const { data, error } = await db()
    .from('user_answers')
    .select('is_correct, questions!inner(question_type, question_subtype), user_attempts!inner(completed_at, tests!inner(type))')
    .eq('user_attempts.user_id', userId)
    .not('user_attempts.completed_at', 'is', null)
    .eq('user_attempts.tests.type', skill)
    .order('user_attempts(completed_at)', { ascending: false })
  if (error) throw error
  return accuracyByType((data ?? []) as unknown as AnswerRow[], NON_DRILLABLE)
    .map(s => ({ ...s, label: questionTypeLabel(s.type) }))
}
