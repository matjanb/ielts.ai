import test from 'node:test'
import assert from 'node:assert/strict'
import { LANGS } from '../lib/i18n/paths.ts'
import { afterRead, asLanguage, forgetOn, ownLanguage, syncPlan } from '../lib/i18n/languageOwner.ts'
import { QUESTION_TYPE_KEY, questionTypeName } from '../lib/i18n/questionTypes.ts'
import { readFileSync } from 'node:fs'

const A = 'user-a', B = 'user-b'

test('only the languages of the site count', () => {
  for (const lang of LANGS) assert.equal(asLanguage(lang), lang)
  for (const bad of [null, undefined, '', 'de', 'null', 'RU']) assert.equal(asLanguage(bad), null)
})

test('the visitor\'s own language: picked in the menu first, then the profile\'s', () => {
  assert.equal(ownLanguage({ picked: 'ru', saved: `${A}:kz` }), 'ru')
  assert.equal(ownLanguage({ picked: null, saved: `${A}:kz` }), 'kz')
  assert.equal(ownLanguage({ picked: null, saved: null }), null)
  // a record written before a language was known
  assert.equal(ownLanguage({ picked: null, saved: `${A}:null` }), null)
})

test('the same browser, the same student, nothing changed: nothing to do', () => {
  assert.deepEqual(syncPlan(A, { shown: 'kz', picked: null, saved: `${A}:kz` }), { do: 'nothing' })
})

test('the student changed the language in this browser: the profile follows', () => {
  assert.deepEqual(syncPlan(A, { shown: 'ru', picked: 'ru', saved: `${A}:kz` }), { do: 'write', lang: 'ru' })
})

test('a new device, opened by a link in another language: the profile is asked, not overwritten', () => {
  const kept = { shown: 'uz', picked: null, saved: null }
  assert.deepEqual(syncPlan(A, kept), { do: 'read' })
  assert.deepEqual(afterRead('kz', kept), { do: 'adopt', lang: 'kz' })
})

test('a new account has no language yet: it gets the one on the screen', () => {
  const kept = { shown: 'ru', picked: null, saved: null }
  assert.deepEqual(syncPlan(A, kept), { do: 'read' })
  assert.deepEqual(afterRead(null, kept), { do: 'write', lang: 'ru' })
  assert.deepEqual(afterRead('xx', kept), { do: 'write', lang: 'ru' })
  assert.deepEqual(afterRead(null, { shown: null, picked: null, saved: null }), { do: 'nothing' })
})

test('a language picked in the menu before signing in is the student\'s decision', () => {
  assert.deepEqual(syncPlan(A, { shown: 'kg', picked: 'kg', saved: null }), { do: 'write', lang: 'kg' })
})

test('another student\'s record in this browser gives nothing to the next one', () => {
  // the first student's record and pick were not cleared (an old visit): the second one's profile decides
  const kept = { shown: 'kz', picked: 'kz', saved: `${A}:kz` }
  assert.deepEqual(syncPlan(B, kept), { do: 'read' })
  assert.deepEqual(afterRead('ru', kept), { do: 'adopt', lang: 'ru' })
  // an id that only begins like the other one is another student
  assert.deepEqual(syncPlan('user-a2', { shown: 'kz', picked: null, saved: `${A}:kz` }), { do: 'read' })
})

test('signing out takes the student\'s language away from the next visitor', () => {
  const all = ['shown', 'picked', 'saved']
  assert.deepEqual(forgetOn('SIGNED_OUT', { saved: `${A}:kz` }), all)
  assert.deepEqual(forgetOn('SIGNED_OUT', { saved: null }), all)
  // the session ended some other way and the student's record is still here
  assert.deepEqual(forgetOn('NO_SESSION', { saved: `${A}:kz` }), all)
  // a visitor who never signed in keeps the language they chose
  assert.deepEqual(forgetOn('NO_SESSION', { saved: null }), [])
  assert.deepEqual(forgetOn('TOKEN_REFRESHED', { saved: `${A}:kz` }), [])
  assert.deepEqual(forgetOn('SIGNED_IN', { saved: `${A}:kz` }), [])
})

test('a pick left by a student whose session ran out does not reach the next one\'s profile', () => {
  // A picked Kazakh; the cookies were cleared without a sign-out; B opens the login page
  let kept = { shown: 'kz', picked: 'kz', saved: `${A}:kz` }
  for (const key of forgetOn('NO_SESSION', kept)) kept = { ...kept, [key]: null }
  assert.deepEqual(kept, { shown: null, picked: null, saved: null })
  // B's browser asks for Russian; B signs in: the profile is asked, nothing of A's is written
  kept = { ...kept, shown: 'ru' }
  assert.deepEqual(syncPlan(B, kept), { do: 'read' })
  assert.deepEqual(afterRead('uz', kept), { do: 'adopt', lang: 'uz' })
})

test('every question type the plan can name has a name in every language', () => {
  const types = ['true_false', 'multiple_choice', 'matching', 'matching_headings', 'fill_blank',
    'note_completion', 'form_completion', 'table_completion', 'summary_completion',
    'sentence_completion', 'flow_chart_completion', 'map_labelling', 'diagram_labelling', 'short_answer']
  for (const lang of LANGS) {
    const daily = JSON.parse(readFileSync(new URL(`../locales/${lang}.json`, import.meta.url), 'utf8')).daily
    for (const type of types) {
      const key = QUESTION_TYPE_KEY[type]
      assert.ok(key, `no key for ${type}`)
      assert.ok(typeof daily[key] === 'string' && daily[key].trim(), `${lang}: daily.${key} is missing`)
    }
  }
})

test('a type nobody named yet is shown as words, never as an id', () => {
  const t = key => ({ 'daily.qtFormCompletion': 'Form completion' })[key] ?? key
  assert.equal(questionTypeName(t, 'form_completion'), 'Form completion')
  assert.equal(questionTypeName(t, 'pick_from_list'), 'Pick from list')
})
