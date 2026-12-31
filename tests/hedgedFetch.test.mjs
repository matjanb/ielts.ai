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
