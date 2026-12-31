import test from 'node:test'
import assert from 'node:assert/strict'
import { hedged } from '../lib/supabase/hedgedFetch.ts'

const opts = { resendAfter: 20, maxSends: 3, giveUp: 200 }
const later = (ms, make, signal) => new Promise((ok, no) => {
  const timer = setTimeout(() => { try { ok(make()) } catch (e) { no(e) } }, ms)
  signal?.addEventListener('abort', () => { clearTimeout(timer); no(new DOMException('x', 'AbortError')) })
})
/** A server whose n-th answer follows the plan: [delay, status | Error]. */
const server = plan => {
  const f = async (_, init) => {
    const [ms, what] = plan[Math.min(f.calls++, plan.length - 1)]
    return later(ms, () => { if (what instanceof Error) throw what; return new Response(String(f.calls), { status: what }) }, init.signal)
  }
  f.calls = 0
  return f
}

const wait = ms => new Promise(r => setTimeout(r, ms))

test('a quick read is sent once', async () => {
  const s = server([[1, 200]])
  assert.equal((await hedged(s, opts)('u')).status, 200)
  await later(60, () => 0)
  assert.equal(s.calls, 1)
})

test('a read that hangs is sent again and the new answer is used', async () => {
  const s = server([[10_000, 200], [1, 200]])
  const from = Date.now()
  assert.equal((await hedged(s, opts)('u')).status, 200)
  assert.equal(s.calls, 2)
  assert.ok(Date.now() - from < 150)
})

test('a slow first answer still counts when the copy fails', async () => {
  assert.equal((await hedged(server([[60, 200], [1, new TypeError('net')], [500, 200]]), opts)('u')).status, 200)
  assert.equal((await hedged(server([[60, 200], [1, 522], [500, 200]]), opts)('u')).status, 200)
})

test('an immediate failure is reported as it is', async () => {
  const s = server([[1, new TypeError('net')]])
  await assert.rejects(hedged(s, opts)('u'), TypeError)
  assert.equal(s.calls, 1)
  assert.equal((await hedged(server([[1, 500]]), opts)('u')).status, 500)
})

test('a read gives up after the deadline', async () => {
  await assert.rejects(hedged(server([[10_000, 200]]), opts)('u'), { name: 'AbortError' })
})

test('a write is never repeated', async () => {
  for (const method of ['POST', 'PATCH', 'DELETE']) {
    let calls = 0
    await hedged(async () => { calls++; return later(60, () => new Response('')) }, opts)('u', { method })
    assert.equal(calls, 1, method)
  }
})

test('the caller can cancel', async () => {
  const c = new AbortController()
  const p = hedged(server([[10_000, 200]]), opts)('u', { signal: c.signal })
  c.abort()
  await assert.rejects(p, { name: 'AbortError' })
})

test('the body of a failed answer can still be read when the other copies break', async () => {
  let n = 0
  const send = (_u, { signal }) => ++n === 1
    ? wait(30).then(() => new Response(new ReadableStream({ start(c) { signal.addEventListener('abort', () => c.error(new DOMException('x', 'AbortError'))); setTimeout(() => { try { c.enqueue(new TextEncoder().encode('down')); c.close() } catch {} }, 60) } }), { status: 522 }))
    : wait(40).then(() => { throw new TypeError('network') })
  const res = await hedged(send, { resendAfter: 10, maxSends: 2, giveUp: 500 })('u')
  assert.equal(res.status, 522)
  assert.equal(await res.text(), 'down')
})

test('signing a link counts as a read; renewing the sign-in is sent once, with a limit', async () => {
  let calls = 0
  const hang = (_u, init) => { calls++; return new Promise((_, no) => init.signal.addEventListener('abort', () => no(init.signal.reason))) }
  const o = { resendAfter: 10, maxSends: 3, giveUp: 60 }
  await assert.rejects(hedged(hang, o)('https://x/storage/v1/object/sign/test-audio', { method: 'POST' }))
  assert.equal(calls, 3)
  calls = 0
  await assert.rejects(hedged(hang, o)('https://x/auth/v1/token?grant_type=refresh_token', { method: 'POST' }))
  assert.equal(calls, 1)
})
