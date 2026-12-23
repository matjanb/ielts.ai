// notes/NN.txt -> supabase/seed_explanations/NN.sql, after checking every note.
// A note: "<question> <sentence ids, or ->" and one line for each language.
// Evidence is taken from the passage by sentence id, so it cannot differ from it.
// "<question> skip" leaves out a question that the passage does not support: no note is better than an invented one.
// "<question> ~<ids>": the answer is in the passage in other words (a word from the question's own list), so it is not looked for.
// Usage: node content/explanations/build-sql.mjs [NN ...]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { sentences } from './sentences.mjs'
import { rightLanguage, sameQuotes } from '../translate.mjs'

const here = new URL('.', import.meta.url)
const LANGS = ['en', 'ru', 'kz', 'uz', 'kg']
const db = JSON.parse(readFileSync(new URL('reading-db.json', here), 'utf8'))
const plain = s => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').toLowerCase()
const sql = v => `'${v.replaceAll("'", "''")}'`
const wanted = process.argv.slice(2)
const files = readdirSync(new URL('notes/', here)).filter(f => !wanted.length || wanted.includes(f.slice(0, 2)))
let bad = 0

for (const file of files) {
  const nn = file.slice(0, 2), title = `Reading Test ${+nn}`
  const sections = db.filter(s => s.title === title)
  const notes = readFileSync(new URL(`notes/${file}`, here), 'utf8').trim().split(/\n(?=\d+ )/).map(block => {
    const [head, ...lines] = block.split('\n'), [n, ids] = head.split(' ')
    return { n: +n, skip: ids === 'skip', reworded: ids[0] === '~', ids: ids === '-' ? [] : ids.replace('~', '').split(',').map(Number), note: Object.fromEntries(lines.map(l => [l.slice(0, 2), l.slice(4).trim()])) }
  })
  const rows = [], skipped = []
  for (const s of sections) {
    const all = sentences(s.passage)
    const text = plain(s.passage.replaceAll('\\n', '\n'))
    for (const q of s.questions) {
      const mine = notes.filter(x => x.n === q.n), fail = why => { bad++; console.log(`${title} Q${q.n}: ${why}`) }
      if (mine.length !== 1) { fail(mine.length ? 'written twice' : 'no note'); continue }
      if (mine[0].skip) { skipped.push(q.id); continue }
      const { ids, note } = mine[0], proof = ids.map(id => all.find(x => x.id === id)?.text)
      if (proof.includes(undefined)) { fail('no such sentence'); continue }
      if (proof.length > 3) fail('too much evidence')
      if ((q.answer === 'NOT GIVEN') !== (ids.length === 0)) fail('evidence does not fit the answer')
      for (const lang of LANGS) {
        if (!note[lang]) { fail(`no ${lang}`); continue }
        if (note[lang].length > 330) fail(`${lang} is too long`)
        if (lang !== 'en' && !sameQuotes(note.en, note[lang])) fail(`${lang}: quotes differ from English`)
        // Short Kazakh and Kyrgyz notes have few letters of their own, so the usual share is not asked for.
        const own = note[lang].replace(/"[^"]*"/g, '')
        if (lang !== 'en' && !(lang === 'kg' ? !/[іғқұәһ]/i.test(own) && /[а-я]/i.test(own) : lang === 'kz' ? /[әғқңөұүһі]/i.test(own) : rightLanguage(lang, note[lang]))) fail(`${lang}: wrong language or letters`)
      }
      for (const [, words] of (note.en ?? '').matchAll(/"([^"]+)"/g))
        if (!text.includes(plain(words)) && !plain(q.text).includes(plain(words))) fail(`"${words}" is not in the passage or the question`)
      // "harbour / harbor": either spelling will do. "(a) pistol": the part in brackets is optional.
      const spellings = q.answer.split(/\/+/).map(w => w.replace(/\([^)]*\)/g, '').trim())
      const loose = w => plain(w).replaceAll('-', ' ').replace(/'s$/, '')
      if (!mine[0].reworded && !spellings.some(w => /^([A-Z]|[ivx]+|TRUE|FALSE|YES|NO|NOT GIVEN)$/.test(w) || loose(proof.join(' ')).includes(loose(w)))) fail('the evidence does not contain the answer')
      rows.push(`(${sql(q.id)}, ${proof.length ? `array[${proof.map(sql).join(', ')}]` : "'{}'"}::text[], ${sql(JSON.stringify(note))}::jsonb)`)
    }
  }
  writeFileSync(new URL(`../../supabase/seed_explanations/${nn}.sql`, here), `-- ${title}: why each answer is right. Built by content/explanations/build-sql.mjs\ninsert into public.question_explanations (question_id, quotes, note) values\n${rows.join(',\n')}\non conflict (question_id) do update set quotes = excluded.quotes, note = excluded.note;\n${skipped.length ? `delete from public.question_explanations where question_id in (${skipped.map(sql).join(', ')});\n` : ''}`)
  console.log(title, rows.length, skipped.length ? `(${skipped.length} left out)` : '')
}
process.exitCode = bad ? 1 : 0
