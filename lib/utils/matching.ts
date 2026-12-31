import type { Question } from '../types/database'

export interface PoolItem { key: string; text: string }

/**
 * Listening matching: the box with the letters A–G is stored on the first question of
 * the block only, in one of two shapes (`matching_pool: true` with { A: '…' }, or
 * `format: 'matching_pool'` with [{ key, text }]). A drill shows every question on its
 * own, so each one gets the whole box, in one shape: `format` + a list.
 */
export function withPools(questions: Question[]): Question[] {
  const box = (q: Question) => q.options as { pool?: unknown; matching_pool?: boolean; format?: string } | null
  const isMatching = (q: Question) => box(q)?.matching_pool === true || /^matching_pool/.test(box(q)?.format ?? '')
  let pool: PoolItem[] = []
  return questions.map(q => {
    if (!isMatching(q)) return q
    const own = box(q)?.pool
    if (Array.isArray(own)) pool = own as PoolItem[]
    else if (own && typeof own === 'object') pool = Object.entries(own as Record<string, string>).map(([key, text]) => ({ key, text }))
    return { ...q, options: { format: 'matching_pool', pool } as unknown as Question['options'] }
  })
}

/** "Write the correct letter, A–H" → ['A', …, 'H']: the answer is a paragraph's letter. */
export function letterRange(instruction: string): string[] {
  const m = instruction.match(/\bletters?,?\s+([A-Z])\s*[-–]\s*([A-Z])\b/)
  if (!m) return []
  const from = m[1].charCodeAt(0), to = m[2].charCodeAt(0)
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => String.fromCharCode(from + i))
}
