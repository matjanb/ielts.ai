// Re-solves every reading passage WITHOUT the answer key and prints disagreements.
// usage: node --env-file=<env with OPENAI_API_KEY> content/blind-solve.mjs reading.json out.json [model]
import { readFileSync, writeFileSync } from 'node:fs'
import OpenAI from 'openai'
const [, , src, out, model = 'gpt-6-luna'] = process.argv
const client = new OpenAI()
const tests = JSON.parse(readFileSync(src, 'utf8'))
const norm = (s) => String(s).toLowerCase().replace(/[’']/g, "'").replace(/\b(the|a|an)\b/g, ' ').replace(/[-–]/g, ' ').replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim()
const variants = (k) => k.split('//').flatMap((v) => { v = v.trim(); return /\(/.test(v) ? [v.replace(/\([^)]*\)/g, ''), v.replace(/[()]/g, '')] : [v] }).map(norm)
const jobs = tests.flatMap((t) => t.sections.map((s) => ({ t, s })))
const results = []
let tokens = [0, 0]
async function run({ t, s }) {
  const qs = s.questions.map((q) => `Q${q.n}. ${q.text}${q.options ? '\nOPTIONS: ' + JSON.stringify(q.options) : ''}`).join('\n\n')
  const prompt = `You are a very careful IELTS Academic Reading candidate and examiner. Answer from the passage only.\n\nPASSAGE\n${s.passage}\n\nQUESTIONS\n${qs}\n\nReturn JSON {"answers":[{"n":number,"answer":"exact answer: TRUE/FALSE/NOT GIVEN/YES/NO, a letter, a roman numeral, or words copied from the passage","problem":"empty string, or a short explanation if the question is ambiguous, has more than one defensible answer, is ungrammatical, or cannot be answered"}]}. Report a problem only if a strict examiner would really reject the question.`
  for (let i = 0; i < 4; i++) {
    try {
      const r = await client.chat.completions.create({ model, reasoning_effort: 'medium', response_format: { type: 'json_object' }, messages: [{ role: 'user', content: prompt }] })
      tokens[0] += r.usage.prompt_tokens; tokens[1] += r.usage.completion_tokens
      const a = JSON.parse(r.choices[0].message.content).answers
      for (const q of s.questions) {
        const g = a.find((x) => Number(x.n) === q.n) || {}
        const ok = variants(q.answer).includes(norm(g.answer ?? ''))
        results.push({ test: t.number, section: s.number, n: q.n, ok, key: q.answer, got: g.answer, problem: g.problem || '', text: q.text.replace(/^\[[^\]]*\]\s*/, ''), evidence: q.evidence })
      }
      return
    } catch (e) { if (i === 3) console.log('FAILED', t.number, s.number, e.message); await new Promise((r) => setTimeout(r, 3000 * (i + 1))) }
  }
}
const q = [...jobs]
await Promise.all(Array.from({ length: 8 }, async () => { while (q.length) await run(q.shift()) }))
results.sort((a, b) => a.test - b.test || a.section - b.section || a.n - b.n)
writeFileSync(out, JSON.stringify(results, null, 1))
console.log('answered', results.length, 'disagree', results.filter((r) => !r.ok).length, 'flagged', results.filter((r) => r.problem).length, 'tokens', tokens)
