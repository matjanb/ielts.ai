// Essays in progress, kept in this browser so that a refresh loses nothing.
// One record per account, test and task. An essay never goes to the server
// before the student submits it.

export type TaskNo = '1' | '2'
/** `graded`: this very text already has a result, so it is not sent for a paid check twice. `resultId`: that result. */
export interface Draft { html: string; text: string; graded?: boolean; resultId?: string }

export const draftKey = (userId: string, testId: string, task: TaskNo) => `writing-draft:${userId}:${testId}:${task}`

export function loadDraft(userId: string, testId: string, task: TaskNo): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(draftKey(userId, testId, task)) ?? 'null')
    return typeof d?.html === 'string' && typeof d.text === 'string' ? d : null
  } catch { return null }
}

/** True only when the text is really in the storage. An empty text removes the draft. */
export function saveDraft(userId: string, testId: string, task: TaskNo, draft: Draft): boolean {
  try {
    if (!draft.text.trim()) { localStorage.removeItem(draftKey(userId, testId, task)); return false }
    localStorage.setItem(draftKey(userId, testId, task), JSON.stringify(draft))
    return true
  } catch { return false }
}

const KEEP = new Set('B STRONG I EM U BR DIV P SPAN H1 H2 H3 H4 H5 H6 UL OL LI BLOCKQUOTE PRE TABLE THEAD TBODY TR TD TH'.split(' '))
const DROP = new Set('SCRIPT STYLE TEMPLATE IFRAME OBJECT EMBED NOSCRIPT TITLE TEXTAREA'.split(' '))

/** Text and simple formatting only: what is pasted from other sites must not come back as live code. */
export function cleanHtml(html: string): string {
  const body = new DOMParser().parseFromString(html, 'text/html').body
  for (const el of Array.from(body.querySelectorAll('*'))) {
    if (DROP.has(el.tagName) || el.namespaceURI !== 'http://www.w3.org/1999/xhtml') el.remove()
    else if (!KEEP.has(el.tagName)) el.replaceWith(...Array.from(el.childNodes))
    else for (const a of Array.from(el.attributes)) el.removeAttribute(a.name)
  }
  return body.innerHTML
}
