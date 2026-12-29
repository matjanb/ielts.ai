export type CoachPart = { text: string } | { href: string }

// Pages the coach may point at. /writing itself has no page, only /writing/<id>.
const PAGE = /^\/(dashboard(\/[\w-]+)?|(reading|listening)(\/[\w-]+)?|writing\/[\w-]+|vocabulary|mock-tests)\/?$/

/**
 * The coach writes addresses into its message. Ours become links; an address of
 * another site, or a word like "reading/listening", stays plain text.
 */
export function coachParts(message: string): CoachPart[] {
  const parts: CoachPart[] = []
  const say = (text: string) => {
    const last = parts.at(-1)
    if (last && 'text' in last) last.text += text
    else if (text) parts.push({ text })
  }
  message.split(/(https?:\/\/\S+|(?:^|[\s(])\/\S+)/).forEach((piece, i) => {
    const m = i % 2 ? piece.match(/^([\s(]?)(\S+?)([.,;:!?)"»]*)$/) : null
    const href = m && ownPage(m[2])
    if (!m || !href) return say(piece)
    say(m[1]); parts.push({ href }); say(m[3])
  })
  return parts
}

function ownPage(address: string): string | null {
  try {
    const url = new URL(address, 'https://ielts.camp')
    const ours = /(^|\.)ielts\.camp$/.test(url.hostname)
    return ours && PAGE.test(url.pathname) ? url.pathname + url.search : null
  } catch { return null }
}
