// node content/samples/build-sql.mjs   -> supabase/seed_writing_samples/*.sql
// Rows find their question by the text of the task, so the same files work on
// any copy of the database. Safe to run again.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { LANGS } from '../translate.mjs'
import { readSamples } from './check.mjs'

const { samples, problems } = readSamples()
if (problems.length) throw new Error(problems.join('\n'))
const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url)))
const tasks = read('tasks.json'), notes = read('notes.json')
const q = v => `'${v.replaceAll("'", "''")}'`
const out = new URL('../../supabase/seed_writing_samples/', import.meta.url)
mkdirSync(out, { recursive: true })

for (let from = 1; from <= 40; from += 10) {
  const rows = samples.filter(s => s.number >= from && s.number < from + 10).map(s => {
    const points = s.points.map(p => {
      const note = { en: p.note.en }
      for (const l of Object.keys(LANGS)) if (!(note[l] = notes[p.note.en]?.[l])) throw new Error(`${s.id}: no ${l} note`)
      return { ...p, note }
    })
    return `(${[q(tasks[s.id].prompt), q(s.task), q(s.low), q(s.high), q(JSON.stringify(points))].join(', ')})`
  })
  const name = `samples_${String(from).padStart(2, '0')}_${from + 9}.sql`
  writeFileSync(new URL(name, out), `insert into public.writing_samples (question_id, low, high, points)
select distinct on (q.id) q.id, v.low, v.high, v.points::jsonb
from (values
${rows.join(',\n')}
) v(prompt, task_type, low, high, points)
join public.questions q on q.question_type = 'essay' and q.question_text = v.prompt and q.options->>'task_type' = v.task_type
on conflict (question_id) do update set low = excluded.low, high = excluded.high, points = excluded.points;
`)
  console.log(name, rows.length)
}
