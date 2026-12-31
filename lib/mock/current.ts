// The unfinished mock, kept in this browser under the student's own key: on a
// shared computer nobody opens, or gets the bands of, somebody else's exam.

export type MockSkill = 'listening' | 'reading' | 'writing' | 'speaking'

/** The graded essays of a mock by task: the id of the saved work, or the band (0 or 1) of a text too short to grade. */
export type MockEssays = Record<'1' | '2', string | number>

export interface CurrentMock {
  id: string
  startedAt: string // ISO: only sections completed after this count toward the mock
  listeningTestId: string | null
  readingTestId: string | null
  writingTestId: string | null
  /** Cached titles so the run screen can label sections without refetching. */
  listeningTitle?: string
  readingTitle?: string
  writingTitle?: string
  /**
   * Bands of the sections finished IN THIS MOCK, written as each completes.
   * This is the source of truth on resume for writing/speaking: their
   * submissions carry no test id, so "latest submission since startedAt" could
   * pick up a standalone drill done mid-mock.
   */
  progress?: Partial<Record<MockSkill, number>>
  essays?: MockEssays
  /** mock_test_started already sent for this mock (a resume must not re-count it). */
  startTracked?: boolean
}

/** Until 2026-12-31 the record had no owner. */
const OLD_KEY = 'mock:current'
const key = (userId: string) => `${OLD_KEY}:${userId}`

function read(k: string): CurrentMock | null {
  try { return JSON.parse(localStorage.getItem(k) ?? 'null') as CurrentMock | null } catch { return null }
}

export const loadCurrentMock = (userId: string) => read(key(userId))

export function saveCurrentMock(userId: string, mock: CurrentMock) {
  localStorage.setItem(key(userId), JSON.stringify(mock))
}

export function clearCurrentMock(userId: string) {
  try { localStorage.removeItem(key(userId)) } catch { /* storage blocked */ }
}

export const hasOldMock = () => read(OLD_KEY) != null

/**
 * Give a record without an owner to the student whose one free mock was claimed
 * at that very moment. Anyone else's stays where it is and is never shown.
 */
export function adoptOldMock(userId: string, freeMockStartedAt: string | null | undefined) {
  const old = read(OLD_KEY)
  if (!old || !freeMockStartedAt || read(key(userId))) return
  if (Math.abs(Date.parse(old.startedAt) - Date.parse(freeMockStartedAt)) > 10 * 60_000) return
  saveCurrentMock(userId, old)
  localStorage.removeItem(OLD_KEY)
}
