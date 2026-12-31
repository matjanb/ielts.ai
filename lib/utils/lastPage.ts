// The last page of the cabinet a free student had open before the plans page.
export const LAST_PAGE_KEY = 'ielts-last-page'

/**
 * Where "Back" on the plans page leads: the page the student came from, or the
 * cabinet. A closed test would only bounce them to the plans again, so a test
 * page becomes its list, and the list of mock tests becomes the cabinet.
 */
export function lastPage(fallback = '/dashboard'): string {
  let path: string | null = null
  try { path = sessionStorage.getItem(LAST_PAGE_KEY) } catch { /* storage blocked */ }
  if (!path || !/^\/[a-z0-9/_-]*$/i.test(path) || path.startsWith('//')) return fallback
  // The list of mock tests sends a free student who has used the free one to the plans: not a way back.
  if (path === '/mock-tests') return fallback
  const test = path.match(/^\/(reading|listening)\/[^/]+/)
  return test ? `/${test[1]}` : path
}
