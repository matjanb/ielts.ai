import test from 'node:test'
import assert from 'node:assert/strict'
import { WORDS, FIVE } from '../lib/games/words.ts'
import { IDIOMS } from '../lib/games/drills.ts'
import { GAMES, buildRound, judge, markGuess, isRight, canPlayFree, dayMarked } from '../lib/games/engine.ts'
import { isKnownWord } from '../lib/games/fiveWords.ts'

test('every example holds the word a game will blank out', () => {
  for (const w of WORDS) assert.match(w.example, new RegExp(`\\b${w.word}\\b`, 'i'), w.word)
  for (const i of IDIOMS) assert.match(i.example, new RegExp(`\\b${i.blank}\\b`, 'i'), i.idiom)
})

test('the bank has no repeats and the letter game has five-letter words', () => {
  assert.equal(new Set(WORDS.map(w => w.word)).size, WORDS.length)
  assert.equal(new Set(IDIOMS.map(i => i.idiom)).size, IDIOMS.length)
  assert.equal(new Set(FIVE).size, FIVE.length)
  for (const w of FIVE) assert.match(w, /^[a-z]{5}$/)
})

test('every round has ten answerable questions', () => {
  for (const g of GAMES.filter(g => g !== 'five')) {
    for (let n = 0; n < 50; n++) {
      const round = buildRound(g)
      assert.equal(round.length, 10, g)
      for (const q of round) {
        assert.ok(q.answer, g)
        if (q.options) {
          assert.equal(new Set(q.options).size, 4, `${g}: ${q.prompt} ${q.options}`)
          assert.ok(q.options.includes(q.answer), g)
        }
        if (q.hint) assert.ok(q.hint.includes('______'), q.hint)
      }
    }
  }
})

test('letters are coloured once each', () => {
  assert.deepEqual(markGuess('water', 'water'), ['hit', 'hit', 'hit', 'hit', 'hit'])
  assert.deepEqual(markGuess('eerie', 'there'), ['near', 'miss', 'near', 'miss', 'hit'])
  assert.deepEqual(markGuess('llama', 'hello'), ['near', 'near', 'miss', 'miss', 'miss'])
})

test('typing is forgiving about case and spaces only', () => {
  assert.ok(isRight('  Water ', 'water'))
  assert.ok(!isRight('watter', 'water'))
})

test('American and British spelling are both right', () => {
  assert.ok(isRight('colors', 'colours'))
  assert.ok(isRight('Colours', 'colours'))
  assert.ok(isRight('program', 'programme'))
  assert.ok(!isRight('hor', 'hour'))
  assert.ok(!isRight('colour', 'colours'))
})

test('a true synonym in "guess the word" is close, not wrong', () => {
  const rounds = Array.from({ length: 200 }, () => buildRound('guess')).flat()
  const crucial = rounds.find(q => q.answer === 'crucial')
  assert.equal(judge('vital', crucial), 'near')
  assert.equal(judge(' Essential ', crucial), 'near')
  assert.equal(judge('crucial', crucial), 'right')
  assert.equal(judge('water', crucial), 'wrong')
  const sustainable = rounds.find(q => q.answer === 'sustainable')
  assert.equal(judge('renewable', sustainable), 'near')
  // In the dictation the word itself is said: a synonym there is a mistake.
  const said = Array.from({ length: 200 }, () => buildRound('spelling')).flat().find(q => q.answer === 'crucial')
  assert.equal(judge('vital', said), 'wrong')
})

test('the synonym game asks only words that have a synonym', () => {
  assert.deepEqual(WORDS.find(w => w.word === 'water').synonyms, [])
  for (let n = 0; n < 200; n++) assert.ok(buildRound('synonyms').every(q => q.prompt !== 'water' && q.answer))
})

test('the letter game takes real words only', () => {
  for (const w of FIVE) assert.ok(isKnownWord(w), w)
  for (const w of ['HOUSE', 'games', 'fibre', 'wrote', 'boxes', 'email']) assert.ok(isKnownWord(w), w)
  for (const w of ['qqqqq', 'abcde', 'asdfg', 'house ', 'hous', '']) assert.ok(!isKnownWord(w), w)
})

test('a free account gets one round of each game a day', () => {
  assert.ok(canPlayFree({}, 'guess', '2026-12-30'))
  assert.ok(!canPlayFree({ guess: '2026-12-30' }, 'guess', '2026-12-30'))
  assert.ok(canPlayFree({ guess: '2026-12-29' }, 'guess', '2026-12-30'))
})

test('two accounts in one browser have separate limits', () => {
  let store = dayMarked({}, 'anna', 'guess', '2026-12-30')
  store = dayMarked(store, 'anna', 'five', '2026-12-30')
  assert.ok(!canPlayFree(store.anna, 'guess', '2026-12-30'))
  assert.ok(!canPlayFree(store.anna, 'five', '2026-12-30'))
  assert.ok(canPlayFree(store.berik, 'guess', '2026-12-30'))
})

test('a word that a student could defend is never a wrong option', () => {
  const near = { breakthrough: 'advancement', ancient: 'aged', obsolete: 'antique', surge: 'advance' }
  for (let n = 0; n < 1500; n++) for (const q of buildRound('synonyms')) {
    assert.equal(q.options.length, 4)
    if (near[q.prompt]) assert.ok(!q.options.includes(near[q.prompt]), q.prompt)
  }
})

import { makeCode, cleanCode, resultFor, outcome } from '../lib/games/challenge.ts'

test('a challenge code is eight clear characters and typing is forgiving', () => {
  for (let i = 0; i < 200; i++) assert.match(makeCode(), /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{8}$/)
  assert.equal(cleanCode(' ab c-23d '), 'ABC23D')
})

test('only the first finished attempt after the challenge counts', () => {
  const a = (completed_at, total_score) => ({ user_id: 'u', test_id: 't', completed_at, total_score, band_score: 6 })
  const list = [a('2026-01-05T00:00:00Z', 39), a('2026-01-03T00:00:00Z', 20), a('2025-12-01T00:00:00Z', 40), a(null, null)]
  assert.equal(resultFor(list, 'u', 't', '2026-01-01T00:00:00+00:00').score, 20)
  assert.equal(resultFor(list, 'someone', 't', '2026-01-01T00:00:00Z'), null)
})

test('the result needs both scores', () => {
  assert.equal(outcome({ score: 30, band: 7 }, null), 'waiting')
  assert.equal(outcome({ score: 30, band: 7 }, { score: 28, band: 6.5 }), 'win')
  assert.equal(outcome({ score: 30, band: 7 }, { score: 30, band: 7 }), 'draw')
})
