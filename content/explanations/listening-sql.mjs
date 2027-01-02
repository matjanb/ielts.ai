// notes.json of listening.mjs -> supabase/seed_explanations/listening/NN.sql, with every note translated and checked.
//   OPENAI_API_KEY=... node content/explanations/listening-sql.mjs <folder>
// Notes that failed a check stay out: the page then shows the answer without a reason.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { LANGS, rightLanguage, sameQuotes, translateAll } from '../translate.mjs'

const dir = process.argv[2], load = f => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))
const notes = Object.entries(load('notes.json')).filter(([, n]) => n.ok)
const { cache } = await translateAll(notes.map(([, n]) => n.why), new URL(`file://${dir}/translations.json`))
const sql = v => `'${v.replaceAll("'", "''")}'`
const out = new URL('../../supabase/seed_explanations/listening/', import.meta.url), tests = {}
let left = 0
for (const [id, n] of notes) {
  const t = cache[n.why] ?? {}, bad = Object.keys(LANGS).filter(l => !t[l] || !sameQuotes(n.why, t[l]) || !rightLanguage(l, t[l]))
  if (bad.length) { left++; console.log(n.at, 'no good translation:', bad.join(' '), '|', n.why); continue }
  const note = { en: n.why, ru: t.ru, kz: t.kz, uz: t.uz, kg: t.kg }
  ;(tests[n.at.slice(0, 2)] ??= []).push([n.at, `(${sql(id)}, array[${n.quotes.map(sql).join(', ')}]::text[], ${sql(JSON.stringify(note))}::jsonb, ${n.from})`])
}
mkdirSync(out, { recursive: true })
for (const [nn, rows] of Object.entries(tests)) {
  rows.sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))
  writeFileSync(new URL(`${nn}.sql`, out), `-- Listening Test ${+nn}: why each answer is right. Built by content/explanations/listening-sql.mjs; needs migration 061.\ninsert into public.question_explanations (question_id, quotes, note, audio_from) values\n${rows.map(r => r[1]).join(',\n')}\non conflict (question_id) do update set quotes = excluded.quotes, note = excluded.note, audio_from = excluded.audio_from;\n`)
}
console.log(Object.values(tests).flat().length, 'notes,', left, 'left out')
