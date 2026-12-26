import { pickLine, type BroVerdict } from './memes'
import { pickWords, type BroLang, type BroWord } from './words'

export interface BroGame {
  lang: BroLang
  words: BroWord[]
  index: number
  score: number
  missed: BroWord[]
  used: Set<string>
}

export const newGame = (lang: BroLang, words: BroWord[] = pickWords()): BroGame =>
  ({ lang, words, index: 0, score: 0, missed: [], used: new Set() })

const clue = (g: BroGame, w: BroWord) => g.lang === 'en'
  ? `Give this clue and ask for the word: "${w.hint}".`
  : `Ask how to say «${w[g.lang]}» in English.`
const secret = (w: BroWord) => `(Expected answer, keep it secret until they try: ${w.en}.)`

export const opening = (g: BroGame) =>
  `[SESSION_START] One short greeting: it is an IELTS check. Then: ${clue(g, g.words[0])} ${secret(g.words[0])}`

/**
 * Scores the answer and returns what Bro has to say next. The word order, the
 * score and the choice of joke live here because the voice model, left alone,
 * gives answers away and loses count.
 */
export function react(g: BroGame, verdict: BroVerdict): string {
  const word = g.words[g.index]
  if (!word) return 'The round is over. Answer briefly, in character. If they want another round, tell them to press the button on the screen.'
  if (verdict === 'other') {
    return `Reply in character in one or two sentences. If it was a question about English or IELTS, answer it correctly. Then go back to the word: ${clue(g, word)} ${secret(word)}`
  }

  const joke = `Joke: "${pickLine(g.lang, verdict, g.used)}"`
  if (verdict === 'right') g.score++
  else g.missed.push(word)
  g.index++
  const verdictLine = verdict === 'right'
    ? `CORRECT, it is "${word.en}". Be loudly proud. ${joke}`
    : verdict === 'wrong'
      ? `WRONG. Mock what exactly they said, outraged. ${joke} Then say the right answer clearly, twice: "${word.en}".`
      : `They do not know. Tragic sigh. ${joke} Then say the right answer clearly, twice: "${word.en}".`

  const next = g.words[g.index]
  if (next) return `${verdictLine} Then the next word. ${clue(g, next)} ${secret(next)}`

  const missed = g.missed.map(w => w.en).join(', ')
  return `${verdictLine} That was the last word. Announce the score: ${g.score} out of ${g.words.length}.${missed ? ` Words to repeat: ${missed}.` : ' A perfect round.'} Say goodbye in character.`
}
