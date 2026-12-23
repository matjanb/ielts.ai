import type { MockSkill } from '@/lib/services/mock'

// Progress inside one mock section, kept in the browser so a refresh in the
// middle loses nothing. One record per section: writing an essay must not race
// with the mock record itself (see CurrentMock).

const key = (mockId: string, skill: MockSkill) => `mock:section:${mockId}:${skill}`

export function loadSection<T extends object>(mockId: string, skill: MockSkill): Partial<T> {
  try { return JSON.parse(localStorage.getItem(key(mockId, skill)) ?? '{}') as Partial<T> } catch { return {} }
}

export function saveSection<T extends object>(mockId: string, skill: MockSkill, patch: Partial<T>) {
  try { localStorage.setItem(key(mockId, skill), JSON.stringify({ ...loadSection<T>(mockId, skill), ...patch })) } catch { /* storage full or blocked */ }
}

export function clearSections(mockId: string) {
  try { for (const s of ['listening', 'reading', 'writing', 'speaking'] as const) localStorage.removeItem(key(mockId, s)) } catch { /* ignore */ }
}
