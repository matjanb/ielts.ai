// Reading questions keep their block instruction in a leading bracket:
//   "[Choose the correct heading … Headings: i=First ii=Second] Paragraph A"
//   "[Complete the notes. Choose ONE WORD ONLY from the passage.] …"
// This splits it into what the student has to see: the instruction, the option
// box (letters or roman numerals) and the question itself.

export interface KeyedOption { key: string; label: string }
/** `heading` is the title of the notes, summary or table that the gaps belong to. */
export interface ReadingInstruction { instruction: string; heading: string; options: KeyedOption[]; text: string }

const BRACKET = /^\s*\[([\s\S]*?)\]\s*/
const KEY = '(?:[A-Z]|[ivx]{1,5})'

export function splitInstruction(questionText: string): ReadingInstruction {
  const m = questionText.match(BRACKET)
  if (!m) return { instruction: '', heading: '', options: [], text: questionText.trim() }
  const body = m[1].trim()
  const text = questionText.slice(m[0].length).trim()

  const options = [...body.matchAll(new RegExp(`(?:^|\\s)(${KEY})=\\s*([\\s\\S]*?)(?=\\s${KEY}=|$)`, 'g'))]
    .map(o => ({ key: o[1], label: o[2].trim() }))
  if (options.length === 0) {
    const h = body.match(/^([\s\S]*for each answer\.)\s+([^.]{2,90})$/i)
    return { instruction: h ? h[1] : body, heading: h ? h[2].trim() : '', options, text }
  }

  let instruction = body.slice(0, body.search(new RegExp(`(?:^|\\s)${KEY}=`))).trim()
    .replace(/\s*(?:Headings|Words|Options|People|Endings|Places):$/i, '').replace(/:$/, '.')
  // Older rows put the "NB You may use any letter more than once." note after the last option.
  const last = options[options.length - 1]
  const nb = last.label.search(/\.?\s*\bNB\b/)
  if (nb >= 0) {
    instruction = `${instruction} ${last.label.slice(nb).replace(/^\.?\s*/, '')}`.trim()
    last.label = last.label.slice(0, nb).trim()
  }
  return { instruction, heading: '', options, text }
}

/** "YES / NO / NOT GIVEN" blocks are stored as true_false too; the instruction tells them apart. */
export function trueFalseChoices(questionText: string): string[] {
  const { instruction } = splitInstruction(questionText)
  return /\bYES\b/.test(instruction) && !/\bTRUE\b/.test(instruction)
    ? ['YES', 'NO', 'NOT GIVEN']
    : ['TRUE', 'FALSE', 'NOT GIVEN']
}

/** Letters to offer when a matching question has no option box, e.g. "Which paragraph … A–G?". */
export function letterRange(questionText: string): string[] {
  const m = splitInstruction(questionText).instruction.match(/\bA\s*[-–]\s*([B-Z])\b/)
  const end = m ? m[1].charCodeAt(0) : 'H'.charCodeAt(0)
  return Array.from({ length: end - 64 }, (_, i) => String.fromCharCode(65 + i))
}
