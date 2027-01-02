// Answer keys use the notation of printed IELTS keys:
//   "A // B"           either answer
//   "harbour/harbor"   either spelling; "short/casual rides" either word
//   "waist(s)", "(a) dome"   the part in brackets is optional

import { british } from './spelling'

const ARTICLE = /^(a|an|the) /
const clean = (s: string) => s
  .toLowerCase()
  .replace(/(?<!\d)\.|\.(?!\d)|[,/#!$£€%^&*;:{}=_`~()]/g, '')
  .replace(/\s+/g, ' ')
  .trim()

const UNITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
const TENS_RE = new RegExp(`\\b(${TENS.join('|')})(?:[ -]?(${UNITS.slice(1, 10).join('|')}))?\\b`, 'g')
const UNITS_RE = new RegExp(`\\b(${UNITS.join('|')})\\b`, 'g')
const MONTH = '(january|february|march|april|may|june|july|august|september|october|november|december)'
const DAY_FIRST = new RegExp(`^(?:the )?(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${MONTH}$`)
const MONTH_FIRST = new RegExp(`^${MONTH} (?:the )?(\\d{1,2})(?:st|nd|rd|th)?$`)

/**
 * IELTS accepts a number in figures or in words, and a date in either order:
 * "ten" and "10", "3:30" and "3.30", "0412 665 903" and "0412665903", "24th of April" and "April 24".
 * The point between figures stays: 4.95 is not 495.
 */
const numbers = (s: string) => s
  .toLowerCase()
  .replace(/\s+/g, ' ')
  .trim()
  .replace(/[.,;:!]+$/, '')
  .replace(TENS_RE, (_, ten: string, unit?: string) => String((TENS.indexOf(ten) + 2) * 10 + (unit ? UNITS.indexOf(unit) : 0)))
  .replace(UNITS_RE, w => String(UNITS.indexOf(w)))
  .replace(/(\d)[.,](?=\d{3}(?!\d))/g, '$1')
  .replace(/(\d)[,:](?=\d)/g, '$1.')
  .replace(/(\d)\s+(?=\d)/g, '$1')
  .replace(/(\d)\.00(?!\d)/g, '$1')
  .replace(DAY_FIRST, '$1 $2')
  .replace(MONTH_FIRST, '$2 $1')

/** The spellings an answer is compared by: "high-tech", "high tech" and "hightech" are one answer. */
function forms(s: string): string[] {
  return [s.replace(/-/g, ' '), s.replace(/-/g, '')].map(numbers).map(v => clean(v).replace(ARTICLE, '')).filter(Boolean)
}

/** "waist(s)" gives "waist" and "waists". */
function expandBrackets(s: string): string[] {
  const m = s.match(/^(.*?)\(([^()]*)\)(.*)$/)
  if (!m) return [s]
  return [m[1] + m[3], m[1] + m[2] + m[3]].flatMap(expandBrackets)
}

/** "short/casual rides" gives "short rides", "casual rides", and each side on its own. */
function expandSlashes(s: string): string[] {
  const sides = s.split('/').map(p => p.trim()).filter(Boolean)
  if (sides.length < 2) return [s]
  const out = [...sides]
  // Swap single words around a slash, keeping the rest of the phrase.
  const words = s.replace(/\s*\/\s*/g, '/').split(/\s+/)
  out.push(...words.reduce<string[]>(
    (acc, w) => acc.flatMap(head => w.split('/').filter(Boolean).map(v => `${head} ${v}`)), ['']))
  // "lots of/plenty of water": the sides share "of", so "lots of water" is meant too.
  const last = sides[sides.length - 1].split(/\s+/)
  for (const side of sides.slice(0, -1)) {
    const at = last.indexOf(side.split(/\s+/).pop()!)
    if (at !== -1 && at < last.length - 1) out.push([side, ...last.slice(at + 1)].join(' '))
  }
  return out
}

// Yes/No/Not-Given and True/False/Not-Given are the same IELTS question type. The
// reading UI shows YES/NO while keys are often stored as True/False.
const asBool = (s: string): boolean | null =>
  s === 'true' || s === 'yes' ? true : s === 'false' || s === 'no' ? false : null

/** The sign may be left out, but pounds are not dollars. */
const currency = (s: string) => s.match(/[£$€]/)?.[0]

export function isAnswerCorrect(userAnswer: string, correctAnswer: string): boolean {
  const typed = forms(userAnswer)
  const user = [...typed, ...typed.map(british)]
  if (!user.length) return false
  const userBool = asBool(user[0])
  const paid = currency(userAnswer)

  // The whole answer must match, not a part of it: "the road was closed" is not
  // a correct answer for "road".
  return correctAnswer
    .split('//')
    .filter(alt => !paid || !currency(alt) || paid === currency(alt))
    .flatMap(alt => [alt, ...expandBrackets(alt).flatMap(expandSlashes)])
    .flatMap(forms)
    .some(key => user.includes(key) || (userBool !== null && userBool === asBool(key)))
}
