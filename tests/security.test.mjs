// Security checks: redirects, secrets, cross-site API writes, admin gates.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { registerHooks } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const stub = src => `data:text/javascript,${encodeURIComponent(src)}`
const STUBS = {
  '@/lib/supabase/middleware': 'export const updateSession = async () => ({ page: true })',
}
registerHooks({
  resolve(spec, ctx, next) {
    if (spec in STUBS) return { url: stub(STUBS[spec]), shortCircuit: true }
    if (spec === 'next/server') return next('next/server.js', ctx)
    if (spec.startsWith('@/')) {
      const base = root + spec.slice(2)
      return { url: pathToFileURL([base + '.ts', base + '/index.ts'].find(existsSync)).href, shortCircuit: true }
    }
    return next(spec, ctx)
  },
})

const { safeNextPath, secretMatches } = await import('@/lib/security')
const { proxy } = await import(pathToFileURL(root + 'proxy.ts').href)
const { NextRequest } = await import('next/server')

test('after sign-in, only paths on this site are allowed', () => {
  assert.equal(safeNextPath('/dashboard/settings?tab=1'), '/dashboard/settings?tab=1')
  for (const bad of ['/.//evil.com', '/a/..//evil.com', 'https://evil.com', '//evil.com', '/\\evil.com', '/\t/evil.com', '/\n/evil.com', 'evil.com', '', null, 'javascript:alert(1)', '/' + 'a'.repeat(600)]) {
    assert.equal(safeNextPath(bad), '/dashboard', String(bad))
  }
})

test('secrets are compared safely and fail closed', () => {
  assert.equal(secretMatches('abc', 'abc'), true)
  assert.equal(secretMatches('abd', 'abc'), false)
  assert.equal(secretMatches('abcd', 'abc'), false)
  assert.equal(secretMatches(null, 'abc'), false)
  assert.equal(secretMatches('', ''), false)
  assert.equal(secretMatches('x', undefined), false)
})

const req = (path, method, headers = {}) =>
  new NextRequest(new URL(path, 'https://ielts-camp-dev.vercel.app'), { method, headers: { host: 'ielts-camp-dev.vercel.app', ...headers } })

test('API writes from another site are refused', async () => {
  const blocked = [
    req('/api/admin/subscription', 'POST', { origin: 'https://evil.com' }),
    req('/api/account/delete', 'POST', { origin: 'null' }),
    req('/api/promo/validate', 'POST', { 'sec-fetch-site': 'cross-site' }),
    req('/api/admin/promo-codes', 'DELETE', { origin: 'https://ielts-camp-dev.vercel.app.evil.com' }),
  ]
  for (const r of blocked) assert.equal((await proxy(r)).status, 403, r.url)
})

test('same-site writes, reads and webhooks pass', async () => {
  const allowed = [
    req('/api/admin/subscription', 'POST', { origin: 'https://ielts-camp-dev.vercel.app' }),
    req('/api/track', 'POST', { 'sec-fetch-site': 'same-origin' }),
    req('/api/entitlement', 'GET', { origin: 'https://evil.com' }),
    req('/api/paddle/webhook', 'POST', {}),
    req('/api/telegram/webhook', 'POST', { origin: 'https://evil.com' }),
  ]
  for (const r of allowed) assert.notEqual((await proxy(r)).status, 403, r.url)
})

const walk = dir => readdirSync(dir).flatMap(f => {
  const p = join(dir, f)
  return statSync(p).isDirectory() ? walk(p) : [p]
})

test('every admin API handler checks for an admin first', () => {
  for (const file of walk(join(root, 'app/api/admin')).filter(f => f.endsWith('route.ts'))) {
    const src = readFileSync(file, 'utf8')
    const handlers = src.split(/export (?:async function|const) (?=GET|POST|PUT|PATCH|DELETE)/).slice(1)
    assert.ok(handlers.length > 0, file)
    for (const h of handlers) {
      const firstLines = h.split('\n').slice(0, 4).join('\n')
      assert.match(firstLines, /getAdminUser\(\)[\s\S]*if \(!admin\) return err\('Forbidden', 403\)/, `${file}: ${h.slice(0, 10)}`)
    }
  }
})

test('the /admin pages are gated on the server by a layout', () => {
  const layout = readFileSync(join(root, 'app/admin/layout.tsx'), 'utf8')
  assert.match(layout, /getAdminUser\(\)/)
  assert.match(layout, /if \(!admin\) notFound\(\)/)
  assert.doesNotMatch(layout, /'use client'/)
})
