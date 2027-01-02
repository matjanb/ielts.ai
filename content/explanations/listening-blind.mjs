// Answers every Listening question from the recording alone, without the key, and prints
// where it differs: the list to check by ear for wrong keys and wrong recordings.
//   OPENAI_API_KEY=... node content/explanations/listening-blind.mjs <folder>
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import OpenAI from 'openai'
import { readable, sentencesOf } from './listening.mjs'

const dir = process.argv[2], load = f => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))
const db = load('questions.json'), openai = new OpenAI({ timeout: 180_000, maxRetries: 3 }), out = existsSync(`${dir}/blind.json`) ? load('blind.json') : {}
const norm = s => String(s).toLowerCase().replace(/(\d)[,.](?=\d{3})/g, '$1').replace(/[^a-z0-9.]+/g, ' ').replace(/\b(the|a|an)\b/g, ' ').replace(/\s+/g, ' ').trim()
const jobs = [...new Set(db.map(q => `${q.title.split(' ').pop().padStart(2, '0')}-${q.sec}`))].filter(k => !out[k])
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let k; (k = jobs.shift());) {
    const [t, sec] = k.split('-').map(Number)
    const qs = readable(db.filter(q => q.title === `Listening Test ${t}` && q.sec === sec)).filter(q => !q.map)
    try {
      const r = await openai.chat.completions.create({
        model: 'gpt-6-luna', reasoning_effort: 'medium', max_completion_tokens: 16000, response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: 'You take an IELTS Listening test. You get what was said (speech recognition, names may be misspelt) and the questions. Answer only from the recording: an option letter, or the exact word(s)/number for a gap. In a "choose TWO" pair give each of the two questions one of the two letters. If the recording does not contain the answer, write "NONE". Return JSON {"<number>": {"a": "answer", "sure": true|false}}.' },
          { role: 'user', content: `RECORDING\n${sentencesOf(load(`${k}.json`).lines).map(s => s.text).join('\n')}\n\nQUESTIONS\n${JSON.stringify(qs.map(q => ({ number: q.n, question: q.question, options: q.options })))}` }],
      })
      out[k] = JSON.parse(r.choices[0].message.content)
      writeFileSync(`${dir}/blind.json`, JSON.stringify(out, null, 1))
    } catch (e) { console.error(k, e.message.slice(0, 100)) }
  }
}))
let same = 0
for (const k of Object.keys(out).sort()) {
  const [t, sec] = k.split('-').map(Number), rows = db.filter(q => q.title === `Listening Test ${t}` && q.sec === sec), qs = readable(rows)
  for (const q of qs) {
    if (q.map) continue
    const o = rows.find(r => r.n === q.n).options ?? {}, pair = o.linked_pair ? qs.filter(x => x.n === q.n || x.n === o.linked_pair) : [q]
    const mine = norm(out[k][q.n]?.a ?? '').replace(/^([a-j]) .*$/, q.options ? '$1' : '$&')
    const keys = pair.flatMap(x => x.key.split(/\/+/)).flatMap(x => [norm(x), norm(x.replace(/\(.*?\)/g, '')), norm(x.replace(/[()]/g, ''))])
    if (keys.includes(mine)) same++
    else console.log(`${k} Q${q.n} key [${q.answer}] heard [${out[k][q.n]?.a}]${out[k][q.n]?.sure ? '' : ' unsure'} | ${q.question.slice(-110)}`)
  }
}
console.log(same, 'the same')
