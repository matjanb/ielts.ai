/* eslint-disable @typescript-eslint/no-explicit-any */
import { createClient } from '@/lib/supabase/client'
import { adoptOldMock, isFreeMock, loadCurrentMock, oldMock, type CurrentMock } from '@/lib/mock/current'

function db() {
  return createClient()
}

/** The student's unfinished mock. Throws when an old record without an owner cannot be checked. */
export async function openMock(userId: string): Promise<CurrentMock | null> {
  // Whose it is, is shown by the free mock claimed at its start, or by a section of
  // it that this student has finished (subscribers claim nothing). Otherwise it
  // stays where it is and is never shown.
  const old = oldMock()
  if (old && !loadCurrentMock(userId)) {
    const { data, error } = await db().from('profiles').select('free_mock_started_at').eq('id', userId).maybeSingle()
    if (error) throw error
    const mine = isFreeMock(old, data?.free_mock_started_at)
      || Object.keys(await getMockAttempts({ userId, listeningTestId: old.listeningTestId, readingTestId: old.readingTestId, since: old.startedAt })).length > 0
    if (mine) adoptOldMock(userId)
  }
  return loadCurrentMock(userId)
}

export type MockAttempts = Partial<Record<'listening' | 'reading', { id: string; band: number }>>

/**
 * Listening/reading attempts of a mock, derived from completed
 * attempts on the chosen tests since `since`. Writing/speaking are NOT
 * recovered from the DB — their submissions carry no test id, so any
 * standalone drill would masquerade as a mock section. They resume from
 * CurrentMock.progress instead.
 */
export async function getMockAttempts(opts: {
  userId: string
  listeningTestId: string | null
  readingTestId: string | null
  since: string
}): Promise<MockAttempts> {
  const testIds = [opts.listeningTestId, opts.readingTestId].filter(Boolean) as string[]
  if (testIds.length === 0) return {}

  const { data, error } = await db()
    .from('user_attempts')
    .select('id, test_id, band_score, completed_at')
    .eq('user_id', opts.userId)
    .in('test_id', testIds)
    .not('completed_at', 'is', null)
    .gte('completed_at', opts.since)
    .order('completed_at', { ascending: false })

  if (error) throw error

  const attempts: MockAttempts = {}
  // first (newest) completed attempt per chosen test id
  for (const a of (data ?? []) as any[]) {
    if (a.band_score == null) continue
    const found = { id: a.id as string, band: Number(a.band_score) }
    if (a.test_id === opts.listeningTestId) attempts.listening ??= found
    if (a.test_id === opts.readingTestId) attempts.reading ??= found
  }
  return attempts
}
