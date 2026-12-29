import test from 'node:test'
import assert from 'node:assert/strict'
import { coachParts } from '../lib/coachText.ts'

test('our addresses in a coach message become links', () => {
  assert.deepEqual(coachParts('Try the drill: /reading/practice?type=multiple_choice.'),
    [{ text: 'Try the drill: ' }, { href: '/reading/practice?type=multiple_choice' }, { text: '.' }])
  assert.deepEqual(coachParts('https://ielts.camp/vocabulary'), [{ href: '/vocabulary' }])
})

test('other sites and plain words stay text', () => {
  for (const s of [
    'See https://ieltszone.org/ielts-listening/listening-with-different-accents/ today',
    'reading/listening today', 'speaking/writing', 'https://ielts.camp.evil.com/reading',
    'https://1.2.3.999/reading', 'go to /writing now', '',
  ]) assert.deepEqual(coachParts(s), s ? [{ text: s }] : [])
})
