import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'

// Candidate speaking recordings are personal data, so they live in the PRIVATE
// `speaking-audio` bucket (see migration 025). The browser uploads its recording
// straight to the bucket under its own `{user_id}/...` prefix — the RLS policy
// confines each user to their own folder — and the grader reads it back here with
// the service-role key to send to the audio model.

const BUCKET = 'speaking-audio'

/** The path if it is a file in this user's own folder, otherwise undefined. The
 *  service-role key skips the bucket's access rules, so the check lives here. */
export function ownRecordingPath(path: unknown, userId: string): string | undefined {
  if (typeof path !== 'string') return undefined
  const [folder, session, file, ...rest] = path.trim().split('/')
  const safe = /^[\w-]+$/.test(session ?? '') && /^[\w-]+\.(wav|mp3)$/.test(file ?? '')
  return folder === userId && safe && rest.length === 0 ? path.trim() : undefined
}

/**
 * Download a stored recording as base64 for sending to an audio model. Returns
 * null if the object is missing or unreadable (grader then falls back to text).
 */
export async function downloadSpeakingAudioBase64(path: string): Promise<string | null> {
  const admin = createAdminClient()
  const { data, error } = await admin.storage.from(BUCKET).download(path)
  if (error || !data) return null
  const buf = Buffer.from(await data.arrayBuffer())
  return buf.toString('base64')
}

/** Delete every recording of a user. Throws if anything could not be removed. */
export async function deleteAllRecordings(userId: string): Promise<void> {
  const bucket = createAdminClient().storage.from(BUCKET)
  const list = async (folder: string) => {
    const { data, error } = await bucket.list(folder, { limit: 1000 })
    if (error) throw error
    return data
  }
  // Layout: {user_id}/{session_id}/full.wav. Folders come back without an id.
  for (;;) {
    const entries = await list(userId)
    if (!entries.length) return
    const nested = await Promise.all(entries.map(async e =>
      e.id ? [`${userId}/${e.name}`] : (await list(`${userId}/${e.name}`)).map(f => `${userId}/${e.name}/${f.name}`)))
    const paths = nested.flat()
    if (!paths.length) return
    const { data: removed, error } = await bucket.remove(paths.slice(0, 1000))
    if (error) throw error
    if (!removed.length) throw new Error('recordings were not removed')
  }
}
