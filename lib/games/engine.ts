// Rules of the mini games, with no React: what a round asks and what counts as right.

import { WORDS, FIVE } from './words.ts'
import { IDIOMS, ERRORS, VERBS } from './drills.ts'

export const GAMES = ['guess', 'five', 'spelling', 'synonyms', 'error', 'verb', 'idiom-fill', 'idiom-choice'] as const
export type GameId = (typeof GAMES)[number]
export const ROUND_SIZE = 10
export const TRIES = 6

export interface Question {
  /** What the student reads. */
  prompt: string
  /** A sentence under the prompt, with the answer blanked out. */
  hint?: string
  answer: string
  /** Typed answers that mean the same: not the word we want, but not a mistake either. */
  near?: string[]
  /** Choice games; absent when the student types the answer. */
  options?: string[]
  /** The word read aloud in the dictation game. */
  say?: string
  /** Shown after answering. */
  note?: string
}

export const isGame = (id: string): id is GameId => (GAMES as readonly string[]).includes(id)

export function shuffle<T>(list: readonly T[], random: () => number = Math.random): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export const blank = (sentence: string, part: string) =>
  sentence.replace(new RegExp(`\\b${part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'), '______')

// The bank is written in British English; IELTS accepts American spelling too.
const AMERICAN: Record<string, string> = {
  color: 'colour', colors: 'colours', neighborhood: 'neighbourhood', program: 'programme',
  mechanize: 'mechanise', computerize: 'computerise', advisor: 'adviser',
}
const clean = (typed: string) => {
  const word = typed.trim().replace(/\s+/g, ' ').toLowerCase()
  return AMERICAN[word] ?? word
}

/** Case, extra spaces and American spelling never make an answer wrong. */
export const isRight = (given: string, answer: string) => clean(given) === clean(answer)

export const judge = (given: string, q: Question): 'right' | 'near' | 'wrong' =>
  isRight(given, q.answer) ? 'right' : q.near?.some(n => isRight(given, n)) ? 'near' : 'wrong'

/** Synonyms of a word, whichever of the two the bank lists them under. */
const sameMeaning = (word: string, synonyms: string[]) =>
  [...synonyms, ...WORDS.filter(o => o.synonyms.includes(word)).map(o => o.word)]

/**
 * Pairs from different topics that the bank does not list as synonyms, but a
 * student could defend: such a word must not be offered as a wrong answer.
 */
const TOO_CLOSE: Record<string, string[]> = {
  breakthrough: ['advancement'], surge: ['advance', 'advancement'], promotion: ['advance', 'rise'],
  prosperity: ['well-being'], welfare: ['wealth'], obsolete: ['antique', 'unnecessary'],
  ancient: ['outdated', 'aged'], elderly: ['antique'], diagnose: ['evaluate'], assess: ['identify'],
}

export function buildRound(game: Exclude<GameId, 'five'>, random: () => number = Math.random): Question[] {
  const mix = <T,>(l: readonly T[]) => shuffle(l, random)
  const pick = <T,>(l: readonly T[]) => mix(l).slice(0, ROUND_SIZE)
  switch (game) {
    case 'guess':
      return pick(WORDS).map(w => ({ prompt: w.definition, hint: blank(w.example, w.word), answer: w.word, near: sameMeaning(w.word, w.synonyms) }))
    case 'spelling':
      return pick(WORDS).map(w => ({ prompt: w.definition, say: w.word, answer: w.word, note: w.example }))
    case 'synonyms':
      return pick(WORDS.filter(w => w.synonyms.length)).map(w => {
        const own = new Set([w.word, ...w.synonyms])
        const others = WORDS.filter(o => o.pos === w.pos && o.topic !== w.topic && o.synonyms.length > 0 && o.synonyms.every(s => !own.has(s)))
        const wrong = [...new Set(mix(others).map(o => o.synonyms[0]))].filter(s => !TOO_CLOSE[w.word]?.includes(s)).slice(0, 3)
        return { prompt: w.word, answer: w.synonyms[0], options: mix([w.synonyms[0], ...wrong]), note: w.definition }
      })
    case 'error':
      return pick(ERRORS).map(e => ({ prompt: '', answer: e.wrong, options: mix([e.wrong, ...e.others]), note: `${e.right} ${e.why}` }))
    case 'verb':
      return pick(VERBS).map(v => ({ prompt: v.sentence, answer: v.options[0], options: mix(v.options) }))
    case 'idiom-fill':
      return pick(IDIOMS).map(i => ({ prompt: i.meaning, hint: blank(i.example, i.blank), answer: i.blank, note: i.idiom }))
    case 'idiom-choice':
      return pick(IDIOMS).map(i => {
        const wrong = mix(IDIOMS.filter(o => o.idiom !== i.idiom)).slice(0, 3).map(o => o.meaning)
        return { prompt: i.idiom, answer: i.meaning, options: mix([i.meaning, ...wrong]), note: i.example }
      })
  }
}

export const pickFive = (random: () => number = Math.random) => FIVE[Math.floor(random() * FIVE.length)]

export type Mark = 'hit' | 'near' | 'miss'

/** Colours of one guess. A letter is "near" only as many times as it is still unplaced. */
export function markGuess(guess: string, answer: string): Mark[] {
  const g = guess.toLowerCase(), a = answer.toLowerCase()
  const left: Record<string, number> = {}
  for (let i = 0; i < a.length; i++) if (g[i] !== a[i]) left[a[i]] = (left[a[i]] ?? 0) + 1
  return [...g].map((ch, i) => {
    if (ch === a[i]) return 'hit'
    if (left[ch]) { left[ch]--; return 'near' }
    return 'miss'
  })
}

/** A free account plays one round of each game a day. `played` maps game → day. */
export type Played = Partial<Record<GameId, string>>
export const canPlayFree = (played: Played | undefined, game: GameId, today: string) => played?.[game] !== today

/** The days of every account that plays in this browser, with one more round marked. */
export const dayMarked = (store: Record<string, Played>, account: string, game: GameId, today: string): Record<string, Played> =>
  ({ ...store, [account]: { ...store[account], [game]: today } })
