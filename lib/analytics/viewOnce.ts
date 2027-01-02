// Counts a view of a page once. No imports here: the browser and the tests both
// read this file.
//
// The same page can be put on the screen twice without being opened twice:
// - a visitor who reads Russian opens / and is moved to /ru a moment later;
// - a visitor changes the language in the menu, and the page is built anew.
// Neither is a new view. So the same event for the same page (whatever its
// language) is not counted again within ten seconds of the last count, and a
// change of language starts those ten seconds again (sameViewAgain).

const WINDOW_MS = 10_000

/** When each page was last counted, by event and page. */
export type Counted = Map<string, number>

const counted: Counted = new Map()
const keyOf = (event: string, path: string) => `${event} ${path}`

/** True when this is a new view of the page; it is then remembered. `path` is the address without its language. */
export function isNewView(event: string, path: string, now: number = Date.now(), seen: Counted = counted): boolean {
  const key = keyOf(event, path)
  const last = seen.get(key)
  if (last !== undefined && now - last < WINDOW_MS) return false
  seen.set(key, now)
  return true
}

/** The page is being shown again in another language: what was counted for it stays one view. */
export function sameViewAgain(path: string, now: number = Date.now(), seen: Counted = counted): void {
  for (const key of seen.keys()) if (key.endsWith(` ${path}`)) seen.set(key, now)
}
