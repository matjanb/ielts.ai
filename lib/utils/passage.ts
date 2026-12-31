// A Reading passage as the page shows it: title lines, then paragraphs, with the
// paragraph letter kept apart from the text. Highlights and quotes are addressed
// by line number and character position in that text.

export interface PassageLine { kind: 'title' | 'subtitle' | 'paragraph'; letter?: string; text: string }

export function passageLines(text: string): PassageLine[] {
  const normalized = text.replace(/\\n/g, '\n')
  const lettered = /\n[A-H]\s{1,3}[A-Z]/.test(normalized) || /^[A-H]\s{1,3}[A-Z]/m.test(normalized)
  const lines = normalized.split('\n').filter(Boolean)
  // "PASSAGE 2: …", "You should spend about 20 minutes…", then a short line: the subtitle,
  // not a paragraph. Questions about "the first paragraph" start counting after it.
  const subtitled = /^You should spend/.test(lines[1]?.trim() ?? '') && (lines[2]?.trim().length ?? 0) < 180
  return lines.map((line, i) => {
    const trimmed = line.trim()
    // The title, and a one-line subtitle when there is one. A long second line is
    // already the first paragraph: it must keep its letter and normal weight.
    if (i === 0 || (i === 1 && trimmed.length < 160)) return { kind: 'title', text: trimmed }
    if (i === 2 && subtitled) return { kind: 'subtitle', text: trimmed }
    const match = lettered ? trimmed.match(/^([A-H])\s{1,3}(.+)/) : null
    return match ? { kind: 'paragraph', letter: match[1], text: match[2].trim() } : { kind: 'paragraph', text: trimmed }
  })
}

export interface Mark { id: string; line: number; start: number; end: number; note?: string }

/** Highlights for whole sentences quoted from the passage. */
export function marksForQuotes(text: string, quotes: string[]): Mark[] {
  const lines = passageLines(text)
  return quotes.flatMap((quote, i) => {
    const line = lines.findIndex(l => l.text.includes(quote))
    if (line < 0) return []
    const start = lines[line].text.indexOf(quote)
    return [{ id: `quote-${i}`, line, start, end: start + quote.length }]
  })
}

/** Cuts a line into pieces, each with the mark that covers it (the latest one wins). */
export function splitByMarks(text: string, marks: Mark[]): { text: string; mark?: Mark }[] {
  const cuts = new Set([0, text.length])
  for (const m of marks) { cuts.add(Math.min(m.start, text.length)); cuts.add(Math.min(m.end, text.length)) }
  const points = [...cuts].sort((a, b) => a - b)
  return points.slice(0, -1).map((from, i) => ({
    text: text.slice(from, points[i + 1]),
    mark: marks.findLast(m => m.start <= from && m.end >= points[i + 1]),
  }))
}
