// Turns reading.json and writing.json into SQL that can be run again safely:
//   node content/build-sql.mjs <outdir>
// Fixed ids, so a second run updates the same rows instead of adding copies.
// New tests are never free and sort after the existing ones.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const outdir = process.argv[2] ?? 'supabase/seed_original_tests'
mkdirSync(outdir, { recursive: true })
const load = f => JSON.parse(readFileSync(new URL(f, import.meta.url)))
const q = v => v === null || v === undefined ? 'null' : typeof v === 'number' ? String(v) : typeof v === 'object' ? `${q(JSON.stringify(v))}::jsonb` : `'${String(v).replaceAll("'", "''")}'`
const id = (kind, test, section = 0, n = 0) => `${kind}2600000-0000-4000-8000-${String(test).padStart(6, '0')}${String(section).padStart(2, '0')}${String(n).padStart(4, '0')}`
const upsert = (table, cols, rows) => `insert into ${table} (${cols.join(', ')}) values\n${rows.map(r => `(${r.map(q).join(', ')})`).join(',\n')}\non conflict (id) do update set ${cols.slice(1).map(c => `${c} = excluded.${c}`).join(', ')};\n`

const T = ['id', 'title', 'type', 'book_number', 'test_number', 'difficulty', 'created_at', 'is_free']
const S = ['id', 'test_id', 'section_number', 'title', 'instructions', 'difficulty']
const Q = ['id', 'section_id', 'question_number', 'question_type', 'question_text', 'image_url', 'options', 'correct_answer', 'points']
const files = []
function emit(name, tests, sections, questions) {
  writeFileSync(`${outdir}/${name}.sql`, `begin;\n${upsert('tests', T, tests)}\n${upsert('test_sections', S, sections)}\n${upsert('questions', Q, questions)}commit;\n`)
  files.push(name)
}
const at = (day, n) => `2026-12-${day}T08:${String(n).padStart(2, '0')}:00Z`

const reading = load('reading.json')
for (let i = 0; i < reading.length; i += 5) {
  const part = reading.slice(i, i + 5)
  emit(`reading_${part[0].number}_${part.at(-1).number}`,
    part.map(t => [id('a', t.number), `IELTS Academic — Reading Test ${t.number}`, 'reading', 0, t.number, 'hard', at(23, t.number), false]),
    part.flatMap(t => t.sections.map(s => [id('b', t.number, s.number), id('a', t.number), s.number, s.title, s.passage, s.difficulty])),
    part.flatMap(t => t.sections.flatMap(s => s.questions.map(x => [id('c', t.number, s.number, x.n), id('b', t.number, s.number), x.n, x.type, x.text, null, x.options ?? null, x.answer, 1]))))
}
const W = 1000 // keeps Writing ids apart from Reading ones
const writing = load('writing.json')
emit(`writing_${writing[0].number}_${writing.at(-1).number}`,
  writing.map(t => [id('a', W + t.number), `IELTS Academic — Writing Test ${t.number}`, 'writing', 0, t.number, 'hard', at(23, t.number), false]),
  writing.flatMap(t => [1, 2].map(n => [id('b', W + t.number, n), id('a', W + t.number), n, `Writing Task ${n}`, n === 1 ? 'You should spend about 20 minutes on this task. Write at least 150 words.' : 'You should spend about 40 minutes on this task. Write at least 250 words.', null])),
  writing.flatMap(t => [
    [id('c', W + t.number, 1, 1), id('b', W + t.number, 1), 1, 'essay', t.task1.text, t.task1.image, { note: 'Write at least 150 words.', minutes: 20, min_words: 150, task_type: '1', task_subtype: t.task1.subtype }, t.task1.reference, 1],
    [id('c', W + t.number, 2, 1), id('b', W + t.number, 2), 1, 'essay', t.task2.text, null, { note: 'Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.', minutes: 40, min_words: 250, task_type: '2' }, null, 1],
  ]))
console.log(files.join('\n'))
