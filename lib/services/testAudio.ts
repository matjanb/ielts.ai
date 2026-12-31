import type { SupabaseClient } from '@supabase/supabase-js'

// Listening audio sits in the private test-audio bucket. Sections still store
// the old public link; it is swapped for a signed one that storage only issues
// when the test is open to the user (migration 044).
const MARKER = '/test-audio/'
const LIFETIME_SECONDS = 6 * 60 * 60 // a test and a slow review fit easily

// Only links into THIS project's storage can be signed here. The dev site's
// copied tests still point at the live project's files; those are left as is.
function isOwnStorage(url: string): boolean {
  const own = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!own) return true
  try {
    return new URL(url).host === new URL(own).host
  } catch {
    return true
  }
}

export function testAudioPath(url: string | null | undefined): string | null {
  if (!url || !isOwnStorage(url)) return null
  const i = url.indexOf(MARKER)
  return i === -1 ? null : decodeURIComponent(url.slice(i + MARKER.length).split('?')[0])
}

/** Replace each item's audio link with a signed one; null when it cannot be signed. */
export async function signTestAudio<T extends { audio_url?: string | null }>(
  db: SupabaseClient,
  rows: T[],
): Promise<T[]> {
  const paths = [...new Set(rows.map(r => testAudioPath(r.audio_url)).filter((p): p is string => !!p))]
  if (paths.length === 0) return rows
  const { data, error } = await db.storage.from('test-audio').createSignedUrls(paths, LIFETIME_SECONDS)
  if (error) throw error // silence instead of a recording would spoil the test
  const signed = new Map((data ?? []).filter(d => d.signedUrl && d.path).map(d => [d.path as string, d.signedUrl]))
  return rows.map(r => {
    const path = testAudioPath(r.audio_url)
    return path ? { ...r, audio_url: signed.get(path) ?? null } : r
  })
}
