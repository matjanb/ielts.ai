import test from 'node:test'
import assert from 'node:assert/strict'
import { foundProgress, progressId, sameAttempt } from '../lib/utils/testProgress.ts'

const HOUR = 3600
const start = 1_800_000_000_000
const after = seconds => start + seconds * 1000

test('the record of a test belongs to one student', () => {
  assert.equal(progressId('user-1', 'test-9'), 'user-1:test-9')
  assert.notEqual(progressId('user-1', 'test-9'), progressId('user-2', 'test-9'))
})

test('nothing kept means a fresh start', () => {
  assert.deepEqual(foundProgress({}, HOUR, start), { kind: 'none' })
  assert.deepEqual(foundProgress({ answers: { a: 'x' } }, HOUR, start), { kind: 'none' })
})

test('inside the time the test goes on, with the clock where it would be', () => {
  const saved = { startedAt: start, answers: { a: 'B', b: '', c: 'TRUE' } }
  assert.deepEqual(foundProgress(saved, HOUR, after(600)), { kind: 'resume', startedAt: start, left: 3000, answered: 2 })
  // a reload a second after Start, before any answer
  assert.deepEqual(foundProgress({ startedAt: start }, HOUR, after(1)), { kind: 'resume', startedAt: start, left: 3599, answered: 0 })
})

test('part of a second is rounded in the student\'s favour', () => {
  assert.equal(foundProgress({ startedAt: start }, HOUR, start + 500).left, 3600)
})

test('time that ran out a little while ago: the answers can still be handed in', () => {
  const saved = { startedAt: start, answers: { a: 'B' } }
  assert.deepEqual(foundProgress(saved, HOUR, after(HOUR)), { kind: 'expired', answered: 1 })
  assert.deepEqual(foundProgress(saved, HOUR, after(HOUR + 3599)), { kind: 'expired', answered: 1 })
})

test('an old record, or one without answers after the time, is dropped', () => {
  assert.deepEqual(foundProgress({ startedAt: start, answers: { a: 'B' } }, HOUR, after(2 * HOUR)), { kind: 'stale' })
  assert.deepEqual(foundProgress({ startedAt: start, answers: {} }, HOUR, after(HOUR + 5)), { kind: 'stale' })
  assert.deepEqual(foundProgress({ startedAt: start }, HOUR, after(HOUR + 5)), { kind: 'stale' })
})

test('a record from the future (the clock of the device was changed) is dropped', () => {
  assert.deepEqual(foundProgress({ startedAt: start, answers: { a: 'B' } }, HOUR, start - 60_000), { kind: 'stale' })
})

test('a tab writes only to the attempt it is taking', () => {
  assert.equal(sameAttempt({ startedAt: start }, start), true)
  // started again in another tab
  assert.equal(sameAttempt({ startedAt: start + 5000 }, start), false)
  // handed in or dropped elsewhere
  assert.equal(sameAttempt({}, start), false)
  assert.equal(sameAttempt({ startedAt: start }, null), false)
})
