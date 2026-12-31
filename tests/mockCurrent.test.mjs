import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { adoptOldMock, clearCurrentMock, hasOldMock, isFreeMock, loadCurrentMock, saveCurrentMock } from '../lib/mock/current.ts'

let store
beforeEach(() => {
  store = new Map()
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => { store.set(k, v) }, removeItem: k => { store.delete(k) } }
})
const at = '2026-12-31T10:00:00.000Z'
const mock = id => ({ id, startedAt: at, listeningTestId: null, readingTestId: null, writingTestId: 'w' })

test('an unfinished mock opens only for its own student', () => {
  saveCurrentMock('ann', mock('m1'))
  assert.equal(loadCurrentMock('ann').id, 'm1')
  assert.equal(loadCurrentMock('bob'), null)
  saveCurrentMock('bob', mock('m2'))
  clearCurrentMock('bob')
  assert.equal(loadCurrentMock('ann').id, 'm1')
})

test('an old mock without an owner goes only to the student whose free mock began at that moment', () => {
  store.set('mock:current', JSON.stringify(mock('old')))
  assert.equal(isFreeMock(mock('old'), null), false)
  assert.equal(isFreeMock(mock('old'), '2026-12-30T10:00:00+00:00'), false)
  assert.equal(loadCurrentMock('bob'), null)
  assert.equal(hasOldMock(), true)
  assert.equal(isFreeMock(mock('old'), '2026-12-31T09:59:58.123+00:00'), true)
  adoptOldMock('ann')
  assert.equal(loadCurrentMock('ann').id, 'old')
  assert.equal(hasOldMock(), false)
})

test('an old mock never replaces a newer one, and broken records are no mock', () => {
  store.set('mock:current', JSON.stringify(mock('old')))
  saveCurrentMock('ann', mock('new'))
  adoptOldMock('ann')
  assert.equal(loadCurrentMock('ann').id, 'new')
  store.set('mock:current:eve', '{oops')
  assert.equal(loadCurrentMock('eve'), null)
})
