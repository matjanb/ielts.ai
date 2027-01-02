// "Work on your mistakes": which questions to show again, and everything the
// student needs to understand one of them outside its test page.

import type { Question } from '@/lib/types/database'
import { groupQuestions } from './multiSelect'
import { mcQuestionText, parseImageUrl, parseMcOptions } from './mcOptions'
import { splitInstruction, trueFalseChoices } from './readingInstruction'

export type ReviewQuestion = Question & { sectionNumber: number; sectionTitle: string; passage: string; audioUrl: string | null }
export interface SavedAnswer { question_id: string; user_answer: string | null; is_correct: boolean | null }
/** quotes: sentences of the passage, or of the recording; audioFrom: the second at which the first one is spoken. */
export interface Explanation { quotes: string[]; note: Record<string, string>; audioFrom?: number | null }

export interface Option { key: string; label: string }
export interface Mistake {
  /** One row, or all the rows of a "choose TWO" question. */
  questions: ReviewQuestion[]
  text: string
  instruction: string
  /** Title of the notes, form or table that a gap belongs to. */
  context: string
  image: string | null
  /** The options to print in full; matching questions have too many, so they only label the answers. */
  choices: Option[]
  /** What the student wrote, with the option's wording. Empty when nothing was answered. */
  given: { text: string; right: boolean }[]
  correct: string[]
}

const obj = (q: Question) => (q.options && typeof q.options === 'object' && !Array.isArray(q.options) ? q.options as Record<string, unknown> : {})
const str = (v: unknown) => (typeof v === 'string' ? v : '')

/** Layout data that Listening keeps only on the first question of a block. */
function fromBlock(q: ReviewQuestion, before: ReviewQuestion[], layout: string, key: string): unknown {
  if (obj(q)[key]) return obj(q)[key]
  const listed = before.findLast(p => { const items = obj(p).items; return Array.isArray(items) && items.some(i => i?.question_number === q.question_number) })
  if (listed) return obj(listed)[key]
  if (!obj(q)[layout]) return undefined
  const first = before.findLast(p => obj(p)[layout] && obj(p)[key])
  return first && obj(first)[key]
}

function optionsOf(q: ReviewQuestion, before: ReviewQuestion[]): Option[] {
  const pool = fromBlock(q, before, 'matching_pool', 'pool')
  if (Array.isArray(pool)) return pool.flatMap(p => (p && typeof p === 'object' && 'key' in p ? [{ key: String(p.key), label: str((p as Record<string, unknown>).text) }] : []))
  if (pool && typeof pool === 'object') return Object.entries(pool).map(([key, label]) => ({ key, label: String(label) }))
  if (q.question_type === 'multiple_choice') return parseMcOptions(q).map(o => ({ key: o.letter, label: o.text }))
  return splitInstruction(q.question_text).options
}

/** "B" becomes "B. a local resident", also inside "B,D"; free text stays as it is. */
function withLabel(answer: string, options: Option[]): string {
  const picked = answer.split(',').map(a => options.find(o => o.key.toLowerCase() === a.trim().toLowerCase()))
  return picked.every(o => o) ? picked.map(o => (o!.label && o!.label !== o!.key ? `${o!.key}. ${o!.label}` : o!.key)).join('; ') : answer
}

function correctText(q: ReviewQuestion, answer: string, options: Option[]): string {
  if (q.question_type === 'true_false' && trueFalseChoices(q.question_text)[0] === 'YES') {
    const yesNo: Record<string, string> = { TRUE: 'YES', FALSE: 'NO' }
    return yesNo[answer.toUpperCase()] ?? answer
  }
  // Printed keys separate the accepted answers with a double slash.
  return withLabel(answer, options).replace(/\s*\/\/\s*/g, ' / ')
}

/** Every question with a wrong or empty answer, in test order. */
export function findMistakes(questions: ReviewQuestion[], saved: Record<string, SavedAnswer>, correct: Record<string, string>): Mistake[] {
  const sections = [...new Set(questions.map(q => q.sectionNumber))].sort((a, b) => a - b)
  return sections.flatMap(n => {
    const rows = questions.filter(q => q.sectionNumber === n).sort((a, b) => a.question_number - b.question_number)
    const blocks = groupQuestions(rows).reduce<ReviewQuestion[][]>((all, item) => {
      const own = item.kind === 'multi' ? item.questions : [item.question]
      // Some "choose TWO" rows only point back at the row above.
      if (obj(own[0]).format === 'multi_ref' && all.length > 0) all[all.length - 1].push(...own)
      else all.push([...own])
      return all
    }, [])
    return blocks.flatMap((own): Mistake[] => {
      if (own.every(q => saved[q.id]?.is_correct)) return []
      const [q] = own, before = rows.slice(0, rows.indexOf(q))
      const options = optionsOf(q, before)
      const { instruction, heading, text } = splitInstruction(q.question_text)
      const mc = q.question_type === 'multiple_choice'
      const titles = [['box', 'box_title'], ['form', 'form_title'], ['table', 'table_title'], ['map_matching', 'map_title'], ['matching_pool', 'pool_title'], ['matching_pool', 'pool_intro'], ['matching_pool', 'instruction']]
      // A subtitle belongs to the box it stands in, so look no further back than the box title.
      const inBox = before.slice(Math.max(0, before.findLastIndex(p => obj(p).box_title)))
      const subtitle = obj(q).box_title && !obj(q).box_subtitle ? '' : str(fromBlock(q, inBox, 'box', 'box_subtitle'))
      const map = obj(q).map_matching ? before.findLast(p => obj(p).map_matching && (p.image_url || obj(p).map_image)) ?? q : q
      const given = new Map(own.flatMap(r => {
        const answer = saved[r.id]?.user_answer?.trim()
        return answer ? [[withLabel(answer, options), !!saved[r.id]?.is_correct] as const] : []
      }))
      return [{
        questions: own,
        text: mc && options.length > 0 ? mcQuestionText(q.question_text) : text,
        instruction: q.question_type === 'true_false' ? '' : instruction,
        context: heading || [...new Set(titles.map(([layout, key]) => str(fromBlock(q, before, layout, key))).concat(subtitle).filter(Boolean))].join(' · '),
        image: parseImageUrl(q.image_url ?? map.image_url ?? (str(obj(map).map_image) || null)).singleImage,
        choices: mc && !obj(q).matching_pool ? options.filter(o => o.label !== o.key) : [],
        given: [...given].map(([text, right]) => ({ text, right })),
        correct: [...new Set(own.map(r => correctText(r, correct[r.id] ?? '', options)).filter(Boolean))],
      }]
    })
  })
}
