// The passage as numbered sentences. Evidence is stored as whole sentences of
// this list, so it always matches the passage the page shows, letter for letter.
import { passageLines } from '../../lib/utils/passage.ts'

const ABBREVIATION = /(?:\b(?:Dr|Mr|Mrs|Ms|St|Prof|Mt|No|vs|etc|approx|Inc|Ltd|Jr|Sr|c|ca|al|Fig|e\.g|i\.e)|\b[A-Z])\.$/
export function sentences(passage) {
  return passageLines(passage).flatMap((line, i) => {
    const out = []
    for (const piece of line.text.split(/(?<=[.!?][’”'")\]]*)\s+(?=[‘“'"([]*[A-Z0-9])/)) {
      const last = out.at(-1)
      if (last && ABBREVIATION.test(last)) {
        const from = line.text.indexOf(last)
        out[out.length - 1] = line.text.slice(from, line.text.indexOf(piece, from + last.length) + piece.length)
      } else out.push(piece)
    }
    return out.map(text => ({ line: i, letter: line.letter, text }))
  }).map((s, i) => ({ id: i + 1, ...s }))
}
