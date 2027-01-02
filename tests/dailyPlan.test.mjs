import test from 'node:test'
import assert from 'node:assert/strict'
import { buildDailyPlan, buildFreePlan, daysUntil, taskKeys } from '../lib/dailyPlan.ts'

const base = { bands: {}, weakHints: ['writing', 'speaking'], dailyMinutes: 60, daySeed: 1 }
const OPEN = ['/games', '/words', '/reading', '/listening', '/mock-tests']

test('a free student gets only tasks that open without a subscription', () => {
  for (const dailyMinutes of [15, 30, 60, 120, 180]) for (const freeMockUsed of [true, false]) {
    const plan = buildFreePlan({ ...base, dailyMinutes, freeMockUsed })
    assert.ok(plan.length > 0)
    for (const task of plan) assert.ok(OPEN.includes(task.route), task.route)
    assert.equal(new Set(plan.map(x => x.route)).size, plan.length)
    assert.equal(plan.some(x => x.route === '/mock-tests'), !freeMockUsed && dailyMinutes >= 60)
  }
})

test('the weaker of Reading and Listening comes first', () => {
  const skills = bands => buildFreePlan({ ...base, bands, freeMockUsed: true }).map(x => x.skill).filter(s => s === 'reading' || s === 'listening')
  assert.deepEqual(skills({ reading: 7, listening: 5 }), ['listening', 'reading'])
  assert.deepEqual(skills({ reading: 5, listening: 7 }), ['reading', 'listening'])
})

test('the plan of a subscriber still covers the weak paid skills', () => {
  assert.ok(buildDailyPlan(base).some(x => x.skill === 'writing'))
})

test('days to the exam count whole days and end after the exam', () => {
  const now = new Date(2027, 0, 1, 23, 30)
  assert.equal(daysUntil('2027-01-01', now), 0)
  assert.equal(daysUntil('2027-01-02', now), 1)
  assert.equal(daysUntil('2027-03-01', now), 59)
  assert.equal(daysUntil('2026-12-31', now), undefined)
  assert.equal(daysUntil(null, now), undefined)
})

test('a mark stays with its task when the list around it changes', () => {
  const before = buildDailyPlan({ ...base, dailyMinutes: 120 })
  const after = buildDailyPlan({ ...base, dailyMinutes: 120, daysToExam: 10, bands: { writing: 8, reading: 4 } })
  for (const plan of [before, after]) {
    const keys = taskKeys(plan)
    assert.equal(new Set(keys).size, keys.length)
    plan.forEach((t, i) => assert.ok(keys[i].startsWith(t.skill + ':')))
  }
  assert.notDeepEqual(taskKeys(before), taskKeys(after))
  assert.deepEqual(taskKeys([{ skill: 'writing' }, { skill: 'mock' }, { skill: 'writing' }]), ['writing:0', 'mock:0', 'writing:1'])
})
