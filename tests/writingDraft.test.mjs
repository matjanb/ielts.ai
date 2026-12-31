import test from 'node:test'
import assert from 'node:assert/strict'
import { loadDraft, saveDraft } from '../lib/writingDraft.ts'

const store = new Map()
let full = false
globalThis.localStorage = {
  getItem: k => store.get(k) ?? null,
  setItem: (k, v) => { if (full) throw new Error('QuotaExceededError'); store.set(k, v) },
  removeItem: k => { store.delete(k) },
}
const draft = text => ({ html: `<b>${text}</b>`, text })

test('a draft comes back only for the same account, test and task', () => {
  assert.equal(saveDraft('ann', 't1', '2', draft('My essay')), true)
  assert.deepEqual(loadDraft('ann', 't1', '2'), draft('My essay'))
  assert.equal(loadDraft('bob', 't1', '2'), null)
  assert.equal(loadDraft('ann', 't2', '2'), null)
  assert.equal(loadDraft('ann', 't1', '1'), null)
})

test('an emptied editor leaves no draft behind', () => {
  saveDraft('ann', 't1', '1', draft('Something'))
  assert.equal(saveDraft('ann', 't1', '1', { html: '<br>', text: '\n' }), false)
  assert.equal(loadDraft('ann', 't1', '1'), null)
})

test('a full or broken storage is not reported as saved', () => {
  full = true
  assert.equal(saveDraft('ann', 't3', '1', draft('Lost')), false)
  full = false
  store.set('writing-draft:ann:t3:1', '{oops')
  assert.equal(loadDraft('ann', 't3', '1'), null)
})
