// Rules of a challenge, with no database.

// No 0/O, 1/I/L: the code is read out loud and typed by hand.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
// Eight characters and a week to use them: a stranger cannot hit a code by trying.
export const CODE_LENGTH = 8
export const CODE_DAYS = 7
export const MAX_OPEN = 10

export const makeCode = (random: () => number = Math.random) =>
  Array.from({ length: CODE_LENGTH }, () => ALPHABET[Math.floor(random() * ALPHABET.length)]).join('')

export const cleanCode = (typed: string) => typed.toUpperCase().replace(/[^A-Z0-9]/g, '')

export interface Attempt { user_id: string; test_id: string; completed_at: string | null; total_score: number | null; band_score: number | null }
export interface Result { score: number; band: number | null }

/** The first finished attempt after the challenge was made: a retake changes nothing. */
export function resultFor(attempts: Attempt[], userId: string, testId: string, since: string): Result | null {
  const first = attempts
    .filter(a => a.user_id === userId && a.test_id === testId && a.completed_at && Date.parse(a.completed_at) >= Date.parse(since))
    .sort((a, b) => Date.parse(a.completed_at!) - Date.parse(b.completed_at!))[0]
  return first ? { score: first.total_score ?? 0, band: first.band_score } : null
}

export type Outcome = 'waiting' | 'win' | 'loss' | 'draw'

export function outcome(mine: Result | null, theirs: Result | null): Outcome {
  if (!mine || !theirs) return 'waiting'
  return mine.score > theirs.score ? 'win' : mine.score < theirs.score ? 'loss' : 'draw'
}
