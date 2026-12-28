// The one word counter for essays: the editor, the checker and the server all
// use it, so a student never sees one number and gets graded on another.

/**
 * Words the way an IELTS examiner counts them: "don't", "well-known", "25%" and
 * "1990" are one word each. Punctuation standing on its own is not a word, and a
 * number is one only next to a real word, so a row of digits adds nothing.
 */
export function countWords(text: string): number {
  const tokens = text.split(/\s+/).filter(t => /[\p{L}\p{N}]/u.test(t))
  const isWord = tokens.map(t => /\p{L}/u.test(t))
  return tokens.filter((_, i) => isWord[i] || isWord[i - 1] || isWord[i + 1]).length
}
