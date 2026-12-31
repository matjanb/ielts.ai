import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('@/')) return next(pathToFileURL(`${process.cwd()}/${specifier.slice(2)}.ts`).href, context)
    if (specifier.startsWith('./') && !/\.\w+$/.test(specifier)) return next(`${specifier}.ts`, context)
    return next(specifier, context)
  },
})

const { resumeAudio, secondsLeft, shortAnswerBand, writingSectionBand } = await import('../lib/mock/timing.ts')
const { nextStep } = await import('../lib/mock/speaking.ts')
const { splitByMarks, passageLines } = await import('../lib/utils/passage.ts')
const { mockExaminer } = await import('../lib/ielts/examiner.server.ts')
const { CUE_CARDS } = await import('../lib/ielts/cueCards.ts')

test('the clock counts from the saved start, whatever happens to the page', () => {
  assert.equal(secondsLeft(0, 3600, 600_000), 3000)
  assert.equal(secondsLeft(0, 3600, 9_999_999), 0)
})

test('the recordings go on without a student who left, but forgive a refresh', () => {
  const lengths = [300, 400, 350, 420]
  assert.deepEqual(resumeAudio({ track: 1, seconds: 100, at: 0 }, lengths, 5_000), { ended: false, track: 1, seconds: 100 })
  assert.deepEqual(resumeAudio({ track: 1, seconds: 100, at: 0 }, lengths, 60_000), { ended: false, track: 1, seconds: 160 })
  assert.deepEqual(resumeAudio({ track: 1, seconds: 100, at: 0 }, lengths, 400_000), { ended: false, track: 2, seconds: 100 })
  // 100 + 1200 s from the start of track 2: over 130 s before "now"
  assert.deepEqual(resumeAudio({ track: 1, seconds: 100, at: 0 }, lengths, 1_200_000), { ended: true, endedAt: 1_070_000 })
  // A length we could not read never skips the recording.
  assert.deepEqual(resumeAudio({ track: 1, seconds: 100, at: 0 }, [null, null, null, null], 900_000), { ended: false, track: 1, seconds: 100 })
})

test('empty and very short essays get the IELTS bands and Task 2 counts double', () => {
  assert.equal(shortAnswerBand(0), 0)
  assert.equal(shortAnswerBand(20), 1)
  assert.equal(shortAnswerBand(21), null)
  assert.equal(writingSectionBand(0, 7), 4.5)
  assert.equal(writingSectionBand(6, 7), 6.5)
})

// Plays a whole interview second by second. `student` says whether the
// candidate is speaking at a given moment of a stage.
function interview(student) {
  const s = { stage: 'part1', total: 0, inStage: 0, busyFor: 8, quiet: 0, speaking: false, answered: false, spoke: false, nudges: 0 }
  const log = [{ stage: 'part1', at: 0 }]
  while (s.stage !== 'done' && s.total < 2000) {
    s.total++; s.inStage++
    if (s.busyFor > 0) { s.busyFor--; s.quiet = 0; continue }
    const silentStage = ['card', 'prep', 'begin', 'close'].includes(s.stage)
    const speaks = !silentStage && student(s)
    if (speaks) { s.speaking = true; s.spoke = true; s.quiet = 0; s.turn = (s.turn ?? 0) + 1 }
    else {
      if (s.speaking) { s.answered = true; if (s.stage !== 'talk') s.nudges = 0; s.turn = 0 }
      s.speaking = false; s.quiet++
    }
    const step = nextStep({ ...s, examinerBusy: false })
    if (!step) continue
    s.answered = false; s.turn = 0; s.quiet = 0
    if ('say' in step) { if (step.say !== 'reply') s.nudges++; s.busyFor = 5; log.push({ say: step.say, stage: s.stage, at: s.total }) }
    else { Object.assign(s, { stage: step.go, inStage: 0, spoke: false, nudges: 0, speaking: false, busyFor: ['prep', 'talk', 'done'].includes(step.go) ? 0 : 8 }); log.push({ stage: step.go, at: s.total }) }
  }
  const at = stage => log.find(l => l.stage === stage && !l.say)?.at
  return { log, at, total: s.total }
}

test('a talkative candidate is stopped after two minutes and the interview lasts 11–14 minutes', () => {
  const r = interview(s => s.stage === 'talk' || (s.turn ?? 0) < 20)
  assert.equal(r.at('begin') - r.at('prep'), 60)
  assert.equal(r.at('round') - r.at('talk'), 120)
  assert.ok(r.total >= 660 && r.total <= 840, `lasted ${r.total}s`)
  assert.ok(!r.log.some(l => l.say === 'more'))
})

test('someone who never stops talking still gets every part', () => {
  const r = interview(() => true)
  for (const stage of ['card', 'talk', 'round', 'part3', 'close', 'done']) assert.ok(r.at(stage), stage)
  assert.ok(r.total <= 840, `lasted ${r.total}s`)
})

test('a short answer in Part 2 is prompted once, then the test goes on', () => {
  const r = interview(s => s.stage === 'talk' ? s.inStage < 20 : (s.turn ?? 0) < 12)
  assert.equal(r.log.filter(l => l.say === 'more').length, 1)
  assert.ok(r.at('round') - r.at('talk') < 60)
  assert.ok(r.total >= 660 && r.total <= 840, `lasted ${r.total}s`)
})

test('a silent candidate is not left waiting for ever', () => {
  const r = interview(() => false)
  assert.equal(r.log.at(-1).stage, 'done')
  assert.ok(r.total < 500)
})

test('the examiner gets the card the candidate sees', () => {
  CUE_CARDS.forEach((card, i) => {
    const text = mockExaminer(i, () => 0.99)
    assert.ok(text.includes(card.topic) && card.points.every(p => text.includes(p)))
    assert.ok(!text.includes('undefined'))
  })
})

test('highlights cut the text without losing a character', () => {
  const text = 'The quick brown fox'
  const parts = splitByMarks(text, [{ id: 'a', line: 0, start: 4, end: 9 }, { id: 'b', line: 0, start: 7, end: 15 }])
  assert.equal(parts.map(p => p.text).join(''), text)
  assert.deepEqual(parts.map(p => p.mark?.id), [undefined, 'a', 'b', 'b', undefined])
  assert.deepEqual(passageLines('Title\nA short subtitle\nA  First paragraph here.\nB  Second one.').map(l => l.letter), [undefined, undefined, 'A', 'B'])
})

test('every matching question of a drill gets the whole box of letters', async () => {
  const { withPools, letterRange } = await import('../lib/utils/matching.ts')
  const list = [{ key: 'A', text: 'one' }, { key: 'B', text: 'two' }]
  const out = withPools([
    { id: '1', options: { matching_pool: true, pool: { A: 'one', B: 'two' } } }, { id: '2', options: { matching_pool: true } },
    { id: '3', options: { format: 'matching_pool', pool: [...list, { key: 'C', text: 'three' }] } }, { id: '4', options: { format: 'matching_pool_ref' } },
    { id: '5', options: { A: 'x', B: 'y' } },
  ])
  assert.deepEqual(out.map(q => q.options.pool?.length), [2, 2, 3, 3, undefined])
  assert.deepEqual(out[1].options, { format: 'matching_pool', pool: list })
  assert.deepEqual(letterRange('Which section contains it? Write the correct letter, A–C.'), ['A', 'B', 'C'])
  assert.deepEqual(letterRange('Write the correct letter A-F. NB You may use any letter more than once.').length, 6)
  assert.deepEqual(letterRange('Choose NO MORE THAN TWO WORDS'), [])
})

test('a subtitle is not the first paragraph', () => {
  const head = 'PASSAGE 2: Title\n\nYou should spend about 20 minutes on Questions 14-26.\n\n'
  const kinds = text => passageLines(text).map(l => l.kind)
  assert.deepEqual(kinds(head + 'A line about the text.\n\nThe first paragraph.'), ['title', 'title', 'subtitle', 'paragraph'])
  assert.deepEqual(kinds(head + 'A long first paragraph. '.repeat(12) + '\n\nSecond.'), ['title', 'title', 'paragraph', 'paragraph'])
})

test('only real words count in an essay, not punctuation or rows of digits', async () => {
  const { countWords } = await import('../lib/ielts/wordCount.ts')
  assert.equal(countWords(''), 0)
  assert.equal(countWords(' , . ,, ; - — ... !!! '), 0)
  assert.equal(countWords('1 1 1 1 11111'), 0)
  assert.equal(countWords('hello my namesiss.    , ., , , , ,, , ,   , , ,, ,, , , ,, , dsd,  dsd ,  , , , , ,, , , 1 1 1 1 11111'), 6)
  assert.equal(countWords("I don't like well-known brands , but it's 25% cheaper."), 9)
  assert.equal(countWords('In 1990, 2000 and 2010 sales rose to $30,000 — a record.'), 11)
})
