import test from 'node:test'
import assert from 'node:assert/strict'
import { isNewView, sameViewAgain } from '../lib/analytics/viewOnce.ts'

test('a page moved to its language a moment later is one view', () => {
  const seen = new Map()
  assert.equal(isNewView('landing_viewed', '/', 1_000, seen), true)
  // / became /ru: the address without its language is the same
  assert.equal(isNewView('landing_viewed', '/', 1_400, seen), false)
})

test('coming back to a page later is a new view', () => {
  const seen = new Map()
  assert.equal(isNewView('checker_viewed', '/essay-checker', 0, seen), true)
  assert.equal(isNewView('checker_viewed', '/essay-checker', 60_000, seen), true)
})

test('a change of language long after the page opened is not a new view', () => {
  const seen = new Map()
  assert.equal(isNewView('checker_viewed', '/essay-checker', 0, seen), true)
  // two minutes of reading, then Kazakh is picked in the menu and the form is built anew
  sameViewAgain('/essay-checker', 120_000, seen)
  assert.equal(isNewView('checker_viewed', '/essay-checker', 120_300, seen), false)
  // the ten seconds run from the change, not for ever
  assert.equal(isNewView('checker_viewed', '/essay-checker', 200_000, seen), true)
})

test('a change of language on one page says nothing about the others', () => {
  const seen = new Map()
  isNewView('pricing_viewed', '/pricing', 0, seen)
  sameViewAgain('/essay-checker', 50_000, seen)
  assert.equal(isNewView('pricing_viewed', '/pricing', 50_100, seen), true)
  // a page never counted is not marked as seen by a change of language
  assert.equal(isNewView('checker_viewed', '/essay-checker', 50_100, seen), true)
  // "/" is not the end of every address
  const other = new Map()
  isNewView('checker_viewed', '/essay-checker', 0, other)
  sameViewAgain('/', 50_000, other)
  assert.equal(isNewView('checker_viewed', '/essay-checker', 50_100, other), true)
})
