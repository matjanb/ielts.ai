import { pickLine, type BroVerdict } from './memes'
import { pickWords, type BroLang, type BroWord } from './words'

/** How Bro plays his next line, and the face he makes. */
export type BroMood = 'calm' | 'proud' | 'angry' | 'laughing' | 'sad'

export interface BroGame {
  lang: BroLang
  spicy: boolean
  words: BroWord[]
  index: number
  score: number
  missed: BroWord[]
  used: Set<string>
  mood: BroMood
}

export const newGame = (lang: BroLang, spicy: boolean, words: BroWord[] = pickWords()): BroGame =>
  ({ lang, spicy, words, index: 0, score: 0, missed: [], used: new Set(), mood: 'calm' })

const clue = (g: BroGame, w: BroWord) => g.lang === 'en'
  ? `Give this clue and ask for the word: "${w.hint}".`
  : `Ask how to say «${w[g.lang]}» in English.`
const secret = (w: BroWord) => `(Expected answer, keep it secret until they try: ${w.en}.)`

const CRIES: Record<BroLang, { roar: string; laugh: string }> = {
  ru: { roar: 'ЧТОООО?!', laugh: 'Ой, не могу' },
  kz: { roar: 'НЕЕЕЕ?!', laugh: 'Ой, өлдім күлкіден' },
  ky: { roar: 'ЭМНЕЕЕ?!', laugh: 'Ой, өлдүм күлкүдөн' },
  uz: { roar: 'NIMAAA?!', laugh: "Voy, o'ldim kulgidan" },
  en: { roar: 'WHAAAT?!', laugh: 'Oh, I am dead' },
}

const acting = (lang: BroLang): Record<BroMood, string> => ({
  calm: 'Warm and cocky.',
  proud: 'PLAY IT: scream of joy, as if he won the world final. Whoop, drag the vowels, laugh with happiness.',
  angry: `PLAY IT: explode. Open with a sudden roar ("ЭЭЭЭ! ${CRIES[lang].roar}"), shout the joke at full volume with your voice breaking, then breathe out heavily and calm down for the answer.`,
  laughing: `PLAY IT: crack up. Start with long, loud, helpless belly laughter ("АХАХАХАХА! ${CRIES[lang].laugh}... ахахаха!"), try to speak through it, burst out laughing again in the middle, catch your breath, then the answer.`,
  sad: 'PLAY IT: tragedy. A long trembling sigh ("Эээх..."), nearly crying, almost whispering, slow, with pauses. Then pull yourself together for the answer.',
})

export const opening = (g: BroGame) =>
  `[SESSION_START] Burst in loudly, like into a gym, happy to see them. One short greeting: it is an IELTS check. Then: ${clue(g, g.words[0])} ${secret(g.words[0])}`

/**
 * Scores the answer, picks the emotion (`g.mood`) and returns what Bro has to say
 * next. Word order, score, joke and emotion live here because the voice model,
 * left alone, gives answers away, loses count and plays everything the same.
 */
export function react(g: BroGame, verdict: BroVerdict): string {
  const word = g.words[g.index]
  if (!word) return 'The round is over. Answer briefly, in character. If they want another round, tell them to press the button on the screen.'
  if (verdict === 'other') {
    g.mood = 'calm'
    return `Reply in character in one or two sentences. If it was a question about English or IELTS, answer it correctly. Then go back to the word: ${clue(g, word)} ${secret(word)}`
  }

  // Wrong answers take turns: he laughs at one and rages at the next.
  const moment = verdict !== 'wrong' ? verdict : g.missed.length % 2 ? 'angry' : 'laughing'
  g.mood = moment === 'right' ? 'proud' : moment === 'no_idea' ? 'sad' : moment
  const act = `${acting(g.lang)[g.mood]} Joke: "${pickLine(g.lang, moment, g.spicy, g.used)}"`
  if (verdict === 'right') g.score++
  else g.missed.push(word)
  g.index++
  const verdictLine = verdict === 'right'
    ? `CORRECT, it is "${word.en}". ${act}`
    : `${verdict === 'wrong' ? 'WRONG. Mock what exactly they said.' : 'They do not know.'} ${act} Then the right answer, clearly, twice: "${word.en}".`

  const next = g.words[g.index]
  if (next) return `${verdictLine} Then the next word. ${clue(g, next)} ${secret(next)}`

  const missed = g.missed.map(w => w.en).join(', ')
  return `${verdictLine} That was the last word. Announce the score like a boxing referee: ${g.score} out of ${g.words.length}.${missed ? ` Words to repeat: ${missed}.` : ' A perfect round.'} Say goodbye in character.`
}
