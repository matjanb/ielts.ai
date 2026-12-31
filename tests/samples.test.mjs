// Model answers for Writing: the content itself, and who may see it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const stub = src => `data:text/javascript,${encodeURIComponent(src)}`
const STUBS = {
  'server-only': '',
  '@/lib/api/helpers': 'export const guarded = h => h; export const getApiUser = async () => globalThis.fake.user; export const err = (error, status) => Response.json({ error }, { status })',
  '@/lib/supabase/admin': 'export const createAdminClient = () => ({ from: table => globalThis.fake.query(table) })',
  '@/lib/supabase/server': 'export const createClient = async () => ({ rpc: async (fn, args) => ({ data: globalThis.fake.open(fn, args) }) })',
}
registerHooks({
  resolve(spec, ctx, next) {
    if (spec in STUBS) return { url: stub(STUBS[spec]), shortCircuit: true }
    if (spec === 'next/server') return next('next/server.js', ctx)
    if (spec.startsWith('@/')) return { url: pathToFileURL([root + spec.slice(2) + '.ts'].find(existsSync)).href, shortCircuit: true }
    return next(spec, ctx)
  },
})
const { GET } = await import('../app/api/writing/samples/route.ts')
const { splitByQuotes } = await import('../lib/utils/quotes.ts')
const { readSamples } = await import('../content/samples/check.mjs')
const { LANGS, rightLanguage, sameQuotes } = await import('../content/translate.mjs')

const ESSAY = '11111111-1111-4111-8111-111111111111'
const rows = {
  writing_submissions: [{ id: ESSAY, user_id: 'me', task_type: '2', prompt: 'Discuss.' }],
  questions: [{ id: 'q1', question_type: 'essay', question_text: 'Discuss.', 'options->>task_type': '2', test_sections: { test_id: 't1' } }],
  writing_samples: [{ question_id: 'q1', low: 'low', high: 'high', points: [] }],
}
function query(table) {
  let found = rows[table]
  const q = { select: () => q, eq: (k, v) => { found = found.filter(r => r[k] === v); return q }, maybeSingle: async () => ({ data: found[0] ?? null }), then: done => done({ data: found }) }
  return q
}
const ask = async (user, submission, open = true) => {
  globalThis.fake = { user: user && { id: user }, query, open: () => open }
  const res = await GET({ nextUrl: new URL(`http://x/api/writing/samples?submission=${submission}`) })
  return [res.status, await res.json()]
}

test('samples go only to the author of an essay on that task', async () => {
  assert.equal((await ask(null, ESSAY))[0], 401)
  assert.equal((await ask('me', 'q1'))[0], 400)
  assert.equal((await ask('me', ESSAY.replaceAll('1', '2')))[0], 404)
  assert.equal((await ask('someone-else', ESSAY))[0], 404)
  assert.deepEqual(await ask('me', ESSAY), [200, { sample: { question_id: 'q1', low: 'low', high: 'high', points: [] } }])
})

test('samples stay closed when the test itself is closed', async () => {
  assert.deepEqual(await ask('me', ESSAY, false), [200, { sample: null }])
})

test('every Writing task has two sound samples and notes in five languages', () => {
  const { samples, problems } = readSamples()
  const notes = JSON.parse(readFileSync(new URL('../content/samples/notes.json', import.meta.url)))
  assert.deepEqual(problems, [])
  assert.equal(samples.length, 80)
  for (const s of samples) for (const p of s.points) for (const lang of Object.keys(LANGS)) {
    const tr = notes[p.note.en]?.[lang]
    assert.ok(tr && sameQuotes(p.note.en, tr) && rightLanguage(lang, tr), `${s.id} ${p.criterion} ${lang}`)
  }
})

test('the samples score close to 6.0 and 7.5 with our own examiner', () => {
  const grades = JSON.parse(readFileSync(new URL('../content/samples/grades.json', import.meta.url)))
  for (const s of readSamples().samples) for (const [band, target] of [['low', 6], ['high', 7.5]]) {
    const g = grades[`${s.id} ${band}`]
    assert.equal(g?.text, s[band], `${s.id} ${band} was changed after grading`)
    const mean = g.bands.reduce((a, b) => a + b, 0) / g.bands.length
    assert.ok(Math.abs(mean - target) < 0.45, `${s.id} ${band}: ${mean}`)
  }
})

test('quotes are cut out of the text without losing a character', () => {
  const text = 'One two three four.'
  const pieces = splitByQuotes(text, ['three', 'One', 'missing', 'two three'])
  assert.equal(pieces.map(p => p.text).join(''), text)
  assert.deepEqual(pieces.filter(p => p.quote !== undefined).map(p => [p.quote, p.text]), [[1, 'One'], [3, 'two three']])
})
