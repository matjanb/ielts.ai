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

/** Asked before a mock is claimed: it lives in this storage, so without it the one free mock would be spent for nothing. */
export function canKeepMock(): boolean {
  try { localStorage.setItem('mock:check', '1'); localStorage.removeItem('mock:check'); return true } catch { return false }
}

/** False when the browser refuses storage. */
export function saveCurrentMock(userId: string, mock: CurrentMock): boolean {
  try { localStorage.setItem(key(userId), JSON.stringify(mock)); return true } catch { return false }
}

export function clearCurrentMock(userId: string) {
  try { localStorage.removeItem(key(userId)) } catch { /* storage blocked */ }
}

export const oldMock = () => read(OLD_KEY)
export const hasOldMock = () => oldMock() != null

/** The one free mock was claimed at the very moment this mock began. */
export const isFreeMock = (mock: CurrentMock, freeMockStartedAt: string | null | undefined) =>
  !!freeMockStartedAt && Math.abs(Date.parse(mock.startedAt) - Date.parse(freeMockStartedAt)) <= 10 * 60_000

/** Give the record without an owner to the student it was proved to belong to. */
export function adoptOldMock(userId: string) {
  const old = oldMock()
  if (!old || read(key(userId))) return
  if (saveCurrentMock(userId, old)) localStorage.removeItem(OLD_KEY)
}
