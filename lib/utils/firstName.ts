/**
 * The first word of a name the student typed, for a letter, a chat or an AI prompt.
 * Only letters, marks, ' and - are kept, 30 at most: the field takes any text.
 */
export function firstName(full: string | null | undefined): string | null {
  const word = (full ?? '').trim().split(/\s+/)[0].replace(/[^\p{L}\p{M}'’-]/gu, '')
  return [...word].slice(0, 30).join('') || null
}
