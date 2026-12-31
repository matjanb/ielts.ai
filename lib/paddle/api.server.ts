import 'server-only'

/**
 * One call to the Paddle API: GET without a body, POST with one. Throws on any failure.
 * PADDLE_API_KEY needs: subscription read and write, discount write.
 */
export async function paddle<T>(path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
  if (!process.env.PADDLE_API_KEY) throw new Error('PADDLE_API_KEY is not set')
  const base = process.env.NEXT_PUBLIC_PADDLE_ENV === 'sandbox'
    ? 'https://sandbox-api.paddle.com'
    : 'https://api.paddle.com'
  const res = await fetch(base + path, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.PADDLE_API_KEY}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(`Paddle API ${res.status}: ${json?.error?.code ?? 'unknown'}`)
  return json.data as T
}
