export interface QuotePiece { text: string; quote?: number }

/**
 * Cuts a text at the given quotes, in the order they stand in the text. `quote`
 * is the index in the list. A quote that is missing or overlaps an earlier one
 * is left as plain text.
 */
export function splitByQuotes(text: string, quotes: string[]): QuotePiece[] {
  const found = quotes
    .map((q, quote) => ({ quote, start: q ? text.indexOf(q) : -1, length: q.length }))
    .filter(f => f.start >= 0)
    .sort((a, b) => a.start - b.start)
  const pieces: QuotePiece[] = []
  let at = 0
  for (const f of found) {
    if (f.start < at) continue
    if (f.start > at) pieces.push({ text: text.slice(at, f.start) })
    pieces.push({ text: text.slice(f.start, f.start + f.length), quote: f.quote })
    at = f.start + f.length
  }
  if (at < text.length) pieces.push({ text: text.slice(at) })
  return pieces
}
