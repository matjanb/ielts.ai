// "Work on your mistakes": who may see the key, which questions come back, and the proof in the passage.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const stub = src => `data:text/javascript,${encodeURIComponent(src)}`
const STUBS = {
  'server-only': '',
  '@/lib/api/helpers': 'export const MAX_SESSION_MINUTES = 240; export const guarded = h => h; export const getApiUser = async () => globalThis.fake.user; export const err = (error, status) => Response.json({ error }, { status }); export const hasActiveSubscription = async () => true; export const recordUsage = async () => {}; export const unavailable = () => err("down", 503)',
  '@/lib/supabase/admin': 'export const createAdminClient = () => ({ from: table => globalThis.fake.query(table) })',
  '@/lib/agent/reactions': 'export const buildInstantReaction = async () => ({ text: "" })',
}
registerHooks({
  resolve(spec, ctx, next) {
    if (spec in STUBS) return { url: stub(STUBS[spec]), shortCircuit: true }
    if (spec === 'next/server') return next('next/server.js', ctx)
    if (spec.startsWith('@/')) return { url: pathToFileURL(root + spec.slice(2) + '.ts').href, shortCircuit: true }
    if (spec.startsWith('.') && ctx.parentURL?.endsWith('.ts')) {
      const file = fileURLToPath(new URL(spec, ctx.parentURL)) + '.ts'
      if (existsSync(file)) return { url: pathToFileURL(file).href, shortCircuit: true }
    }
    return next(spec, ctx)
  },
})
const { GET } = await import('../app/api/attempts/[attemptId]/results/route.ts')
const { POST: grade } = await import('../app/api/attempts/grade/route.ts')
const { findMistakes } = await import('../lib/utils/mistakes.ts')
const { marksForQuotes, passageLines } = await import('../lib/utils/passage.ts')

const tables = () => ({
  tests: [{ id: 't1', type: 'reading', is_free: true }],
  user_attempts: [{ id: 'done', user_id: 'me', test_id: 't1', completed_at: '2026-01-01' }, { id: 'running', user_id: 'me', test_id: 't1', completed_at: null }],
  test_sections: [{ id: 's1', test_id: 't1', section_number: 1 }],
  questions: [{ id: 'q1', section_id: 's1', question_number: 1, question_type: 'fill_blank', question_text: '___', options: null, correct_answer: 'SECRET' }],
  question_explanations: [{ question_id: 'q1', quotes: ['The SECRET.'], note: { en: 'Because.' } }],
  user_answers: [], band_score_history: [], study_sessions: [],
})
function fake(user, data = tables()) {
  globalThis.fake = {
    user: user && { id: user },
    query(table) {
      let rows = data[table] ?? [], one = false
      const q = {
        select: () => q, eq: (k, v) => { rows = rows.filter(r => r[k] === v); return q }, in: (k, v) => { rows = rows.filter(r => v.includes(r[k])); return q },
        single: () => { one = true; return q }, maybeSingle: () => { one = true; return q },
        insert: () => q, upsert: () => q, update: () => q,
        then: done => done({ data: one ? rows[0] ?? null : rows, error: null }),
      }
      return q
    },
  }
}
const results = async (user, attemptId) => {
  fake(user)
  const res = await GET({}, { params: Promise.resolve({ attemptId }) })
  return [res.status, await res.text()]
}

test('the key and the explanations go only to the owner of a finished attempt', async () => {
  for (const [user, attempt, status] of [[null, 'done', 401], ['someone-else', 'done', 404], ['me', 'nothing', 404], ['me', 'running', 409]]) {
    const [code, body] = await results(user, attempt)
    assert.equal(code, status)
    assert.doesNotMatch(body, /SECRET|Because/)
  }
  const [code, body] = await results('me', 'done')
  assert.equal(code, 200)
  assert.deepEqual(JSON.parse(body), { correctAnswers: { q1: 'SECRET' }, explanations: { q1: { quotes: ['The SECRET.'], note: { en: 'Because.' } } } })
})

test('grading answers with the score only, so a mock cannot leak the key', async () => {
  for (const attemptId of ['running', 'done']) {
    fake('me')
    const res = await grade({ json: async () => ({ testId: 't1', skill: 'reading', answers: { q1: 'wrong' }, attemptId }) })
    const body = await res.text()
    assert.equal(res.status, 200, body)
    assert.equal(JSON.parse(body).attemptId, attemptId)
    assert.doesNotMatch(body, /SECRET|correctAnswer/)
  }
})

let n = 0
const question = (over = {}) => ({ id: `id${++n}`, question_number: n, question_type: 'fill_blank', question_text: 'Text', options: null, image_url: null, sectionNumber: 1, sectionTitle: '', passage: '', ...over })
const review = (qs, answers, key) => findMistakes(qs, Object.fromEntries(qs.map((q, i) => [q.id, { question_id: q.id, user_answer: answers[i]?.[0] ?? null, is_correct: !!answers[i]?.[1] }])), Object.fromEntries(qs.map((q, i) => [q.id, key[i]])))

test('only wrong and empty answers come back, in test order', () => {
  const qs = [question({ sectionNumber: 2 }), question(), question(), question()]
  const got = review(qs, [['x', false], ['ok', true], [null, false], ['y', false]], ['a', 'ok', 'b', 'c // d'])
  assert.deepEqual(got.map(m => m.questions[0].id), [qs[2].id, qs[3].id, qs[0].id])
  assert.deepEqual(got[0].given, [])
  assert.deepEqual(got[1].correct, ['c / d'])
  assert.deepEqual(review(qs, qs.map(() => ['z', true]), ['z', 'z', 'z', 'z']), [])
})

test('a "choose TWO" question is one card', () => {
  const text = 'Which TWO are true? A) one B) two C) three'
  const qs = [question({ question_type: 'multiple_choice', question_text: text }), question({ question_type: 'multiple_choice', question_text: text })]
  const [card, ...rest] = review(qs, [['A', true], ['B', false]], ['A', 'C'])
  assert.equal(rest.length, 0)
  assert.equal(card.text, 'Which TWO are true?')
  assert.deepEqual(card.given, [{ text: 'A. one', right: true }, { text: 'B. two', right: false }])
  assert.deepEqual(card.correct, ['A. one', 'C. three'])
})

test('Listening questions bring the options and titles of their block', () => {
  const qs = [
    question({ question_type: 'multiple_choice', question_text: 'the boots', options: { matching_pool: true, pool: { A: 'too old', B: 'too dirty' }, pool_title: 'Reasons' } }),
    question({ question_type: 'multiple_choice', question_text: 'the trainers', options: { matching_pool: true } }),
    question({ options: { box: true, box_title: 'Farm', box_subtitle: 'Costs' } }), question({ options: { box: true } }), question(),
    question({ options: { box: true, box_title: 'Lake' } }), question({ options: { box: true } }),
  ]
  const got = review(qs, [], ['A', 'B', 'x', 'y', 'z', 'v', 'w'])
  assert.deepEqual([got[1].context, got[1].correct], ['Reasons', ['B. too dirty']])
  assert.deepEqual(got.slice(2).map(m => m.context), ['Farm · Costs', 'Farm · Costs', '', 'Lake', 'Lake'])
})

test('YES / NO questions never show TRUE / FALSE', () => {
  const [card] = review([question({ question_type: 'true_false', question_text: '[Write YES, NO or NOT GIVEN] Birds sing.' })], [['NO', false]], ['TRUE'])
  assert.deepEqual([card.text, card.correct], ['Birds sing.', ['YES']])
})

test('a quote is highlighted exactly where it stands', () => {
  const passage = 'Title\\n\\nA  First one. Second one.\nB  Third one.'
  const marks = marksForQuotes(passage, ['Second one.', 'Third one.', 'Not there.'])
  const lines = passageLines(passage)
  assert.deepEqual(marks.map(m => lines[m.line].text.slice(m.start, m.end)), ['Second one.', 'Third one.'])
})
