import test from 'node:test'
import assert from 'node:assert/strict'
import { currentBands } from '../lib/utils/currentBands.ts'

const NOW = Date.parse('2026-12-31T12:00:00Z')
const row = (skill, score, daysAgo) => ({ skill, score, recorded_at: new Date(NOW - daysAgo * 86400000).toISOString() })

test('practice after a mock moves the overall band', () => {
  const rows = [row('overall', 3.5, 10), row('reading', 3, 11), row('reading', 5, 2), row('writing', 4, 11)]
  assert.equal(currentBands(rows, 30, NOW).overall, 4.5)
})

test('right after a full mock the overall band is the one the mock showed', () => {
  const rows = [row('writing', 7, 1.02), row('reading', 7, 1.03), row('overall', 6, 1)]
  assert.equal(currentBands(rows, 30, NOW).overall, 6)
})

test('the order of the rows does not matter', () => {
  const rows = [row('writing', 6.5, 9), row('writing', 4, 3), row('writing', 5.5, 1)]
  assert.deepEqual(currentBands(rows, 30, NOW), currentBands([...rows].reverse(), 30, NOW))
  assert.equal(currentBands(rows, 30, NOW).latest.writing, 5.5)
})

test('the change counts from the first score of the period', () => {
  const rows = [row('writing', 8, 60), row('writing', 6.5, 9), row('writing', 4, 3), row('writing', 5.5, 1)]
  assert.equal(currentBands(rows, 30, NOW).delta.writing, -1)
  assert.equal(currentBands(rows, Infinity, NOW).delta.writing, -2.5)
  assert.equal(currentBands([row('writing', 8, 60)], 30, NOW).delta.writing, 0)
})

test('no scores: no overall band', () => {
  assert.deepEqual(currentBands([], 30, NOW), { latest: {}, delta: {}, overall: 0, points: [] })
})

test('the chart has the overall band after every graded work and ends at the overall band', () => {
  const rows = [row('reading', 5, 9), row('writing', 6, 7), row('overall', 6.5, 5), row('reading', 7, 3), row('speaking', 4, 1)]
  const { points, overall } = currentBands([...rows].reverse(), 30, NOW)
  assert.deepEqual(points.map(p => p.band), [5, 5.5, 6.5, 6.5, 5.5])
  assert.equal(points.at(-1).band, overall)
  assert.equal(points.at(-1).at, rows.at(-1).recorded_at)
})

test('scores saved at the same moment give one answer in any order', () => {
  const rows = [row('writing', 7, 1), row('writing', 4, 1)]
  assert.deepEqual(currentBands(rows, 30, NOW), currentBands([...rows].reverse(), 30, NOW))
})
