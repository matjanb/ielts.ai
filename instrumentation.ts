import type { Instrumentation } from 'next'

// Next.js calls this for every unhandled server error (pages, routes, actions).
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { reportError } = await import('@/lib/monitoring/report.server')
  await reportError(`${context.routeType} ${context.routePath}`, error)
}
