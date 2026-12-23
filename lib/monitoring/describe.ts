/** One short line about an error, without emails or long texts (it goes to Telegram). */
export function describeError(error: unknown): string {
  const e = (error ?? {}) as { name?: unknown; message?: unknown; status?: unknown; code?: unknown }
  const message = typeof error === 'string' ? error : typeof e.message === 'string' ? e.message : 'unknown error'
  const tags = [e.name, e.status, e.code].filter(v => typeof v === 'string' || typeof v === 'number')
  return [...new Set(tags), message]
    .join(' · ')
    .replace(/[^\s@]+@[^\s@]+/g, '[email]')
    .replace(/\s+/g, ' ')
    .slice(0, 250)
}
