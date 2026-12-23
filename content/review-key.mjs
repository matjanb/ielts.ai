// Adversarial review of the answer key. usage: node --env-file=... content/review-key.mjs reading.json out.json
import { readFileSync, writeFileSync } from 'node:fs'
import OpenAI from 'openai'
const [, , src, out, model = 'gpt-6-luna'] = process.argv
const client = new OpenAI()
const jobs = JSON.parse(readFileSync(src, 'utf8')).flatMap((t) => t.sections.map((s) => ({ t, s })))
const res = []
async function run({ t, s }) {
  const qs = s.questions.map((q) => `Q${q.n}. ${q.text}${q.options ? '\nOPTIONS: ' + JSON.stringify(q.options) : ''}\nKEY: ${q.answer}`).join('\n\n')
  const prompt = `You are the chief examiner who approves IELTS Academic Reading papers. Find REAL defects only: a wrong key; a second answer that a strict examiner would have to accept (say which); FALSE/NO that should be NOT GIVEN or the reverse; a gap that is ungrammatical once filled; a question that gives away its own answer; a language error in the passage or question; a well-known real-world fact that the passage states wrongly. In keys "//" separates accepted alternatives and (x) is optional. In "Choose TWO" questions the two numbers share one stem and each holds one letter; that is correct. Invented researchers are allowed. Do not report matters of taste.\n\nPASSAGE\n${s.passage}\n\nQUESTIONS\n${qs}\n\nReturn JSON {"defects":[{"q":number or 0 for the passage,"severity":"high|medium|low","defect":"...","fix":"..."}]}. An empty list is a perfectly good answer.`
  for (let i = 0; i < 4; i++) try {
    const r = await client.chat.completions.create({ model, reasoning_effort: 'high', response_format: { type: 'json_object' }, messages: [{ role: 'user', content: prompt }] })
    for (const d of JSON.parse(r.choices[0].message.content).defects) res.push({ test: t.number, section: s.number, ...d })
    return
  } catch (e) { if (i === 3) console.log('FAILED', t.number, s.number, e.message); await new Promise((r) => setTimeout(r, 3000 * (i + 1))) }
}
const q = [...jobs]
await Promise.all(Array.from({ length: 15 }, async () => { while (q.length) await run(q.shift()) }))
res.sort((a, b) => a.test - b.test || a.section - b.section || a.q - b.q)
writeFileSync(out, JSON.stringify(res, null, 1))
console.log(res.length, 'reports')
