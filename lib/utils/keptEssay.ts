// An essay checked on /essay-checker before sign-up waits on the server for 7 days,
// tied to this browser by a cookie the page cannot read. This mark only says
// "ask the server": without it the cabinet makes no extra request for everyone else.
const KEY = 'ielts-kept-essay'
const WEEK = 7 * 24 * 60 * 60 * 1000

export function markKeptEssay() {
  try { localStorage.setItem(KEY, String(Date.now())) } catch { /* storage blocked: the card is simply not offered */ }
}

export function hasKeptEssay(): boolean {
  try {
    const at = Number(localStorage.getItem(KEY))
    if (!at) return false
    if (Date.now() - at > WEEK) { localStorage.removeItem(KEY); return false }
    return true
  } catch { return false }
}

export function clearKeptEssay() {
  try { localStorage.removeItem(KEY) } catch { /* nothing to clear */ }
}
