// Writes why each Listening answer is right, with the sentence or two of the recording that prove it.
//   OPENAI_API_KEY=... node content/explanations/listening.mjs <folder> [section filter, e.g. "^02-"]
// <folder> has questions.json and one transcript per recording (NN-S.json: { lines: [{ from, to, text }] }).
// The transcripts stay out of the repository: the site stores only the short excerpts.
// The steps are those of the Reading notes: write, check by program, check by a second request, write again.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import OpenAI from 'openai'

const dir = process.argv[2], filter = new RegExp(process.argv[3] ?? '')
const load = f => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8'))
const db = load('questions.json'), saved = existsSync(`${dir}/notes.json`) ? load('notes.json') : {}
const openai = new OpenAI({ timeout: 180_000, maxRetries: 2 })
const usage = { in: 0, out: 0 }

const plain = s => s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/\s+/g, ' ')
const letters = s => plain(s).replace(/(\d)[,.](?=\d)/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim()
const tidy = s => s.trim().replace(/[«»]/g, '"').replace(/([,.;])"(?=\s|$)/g, '"$1')
const words = s => letters(s).split(' ')

/** Whisper cuts lines by time, not by sentence: join them and cut again at full stops. */
export function sentencesOf(lines) {
  let text = ''
  const marks = lines.map(l => { const at = text.length; text += l.text + ' '; return { at, end: text.length, from: l.from, to: l.to } })
  // It sometimes forgets the full stop: "...known as stylets These are sharp".
  const STARTS = "These|Those|This|So|Well|Most|There|There's|They|They're|It|It's|But|And|However|The|In|We|He|She|You|If|Now|Then|Another|One|For|As|When|What|That|Its|To"
  text = text.replace(new RegExp(`(?<!\\b(?:called|named|the|is|of|as)) (?<=[a-z0-9] )(${STARTS})(?= [a-z])`, 'g'), '\u0001$1')
  const out = []
  let at = 0
  for (const piece of text.split(/(?<=[.!?]["']?)\s+(?=["']?[A-Z0-9])|\u0001/)) {
    const start = text.indexOf(piece, at), m = marks.findLast(x => x.at <= start)
    at = start + piece.length
    out.push({ id: out.length + 1, from: +(m.from + (m.to - m.from) * (start - m.at) / (m.end - m.at)).toFixed(1), text: piece.trim().replace(/[a-z0-9]$/, '$&.') })
  }
  return out
}

/** Every question with its options and a right answer that can be read on its own. */
export function readable(rows) {
  let pool = null, subtitle = ''
  return rows.map((q, i) => {
    const o = q.options ?? {}
    if (o.pool) pool = Array.isArray(o.pool) ? Object.fromEntries(o.pool.map(p => [p.key, p.text])) : o.pool
    if (o.box_subtitle) subtitle = o.box_subtitle
    const matching = o.matching_pool || /^matching_pool/.test(o.format ?? '')
    const first = o.hidden_label ? rows[i - 1] : q, fo = first.options ?? {}
    const choices = matching ? pool : Array.isArray(fo.choices) ? Object.fromEntries(fo.choices.map(c => [c.key, c.text])) : Object.fromEntries(Object.entries(fo).filter(([k]) => /^[A-J]$/.test(k)))
    const label = choices?.[q.answer]
    return { n: q.n, type: q.type, id: q.id, map: !!o.map_matching, question: [o.box_title, !choices || !Object.keys(choices).length ? subtitle : '', first.text].filter(Boolean).join(' | '),
      ...(choices && Object.keys(choices).length ? { options: choices } : {}), key: q.answer, answer: label ? `${q.answer}: ${label}` : q.answer }
  })
}

function problemsOf(q, note, list) {
  const out = [], proof = note.s.map(id => list.find(s => s.id === id))
  if (proof.some(p => !p)) return ['a sentence number that does not exist']
  if (!note.s.length) out.push('no evidence sentence')
  if (note.s.length > 2) out.push('more than 2 evidence sentences')
  if (note.quotes.join(' ').split(/\s+/).length > 75) out.push('the excerpt is longer than 75 words: choose fewer or shorter sentences')
  if (!/[.!?]"?$/.test(note.why)) out.push('the note is cut off')
  if (note.why.split(/\s+/).length > 50) out.push('longer than 50 words')
  if ((note.why.match(/"/g)?.length ?? 0) % 2) out.push('unpaired quotes')
  if (/sentence \d|\bs\d+\b|\[\d+\]|answer key|the student|transcript/i.test(note.why)) out.push('mentions sentence numbers, the key, the transcript or "the student"')
  const source = plain([...note.quotes, q.question, q.answer, ...Object.values(q.options ?? {})].join(' '))
  for (const [, quote] of note.why.matchAll(/"([^"]*)"/g)) if (!source.includes(plain(quote).replace(/[.,;:]$/, ''))) out.push(`"${quote}" is not in the chosen sentences or the question`)
  return out
}
/** Whisper mishears names; a corrected sentence may differ in two words at most. */
const smallFix = (a, b) => { const x = words(a), y = words(b); return Math.abs(x.length - y.length) <= 2 && x.filter(w => !y.includes(w)).length <= 2 && y.filter(w => !x.includes(w)).length <= 2 }

const write = `You write short answer explanations for an IELTS Listening practice site. Students read them after the test, for the questions they got wrong.
You get the recording as numbered sentences (made by speech recognition, so names may be misspelt) and questions with their correct answers.
For every question return:
- "s": the number of the sentence that proves the answer, or two numbers when one is not enough. Never more than 2. The speakers often mention a wrong option first and then correct it: choose the place that proves the right answer. For a gap-fill the sentence must contain the answer itself (a number may be spoken in another form).
- "fix": {} normally. If a chosen sentence contains a word that speech recognition clearly misheard (the correct answer or a name in the question shows the right spelling), return {"<sentence number>": "the whole sentence with only that word corrected"}.
- "why": 1 or 2 plain sentences, at most 40 words in total, that explain why this answer is right: connect the wording of the question with what the speaker says (synonyms, a correction, contrast). For multiple choice and matching explain the meaning of the right option, not only its letter; when the recording mentions a tempting wrong option, say in a few words why it is wrong.
- "doubt": "" normally. If the recording does not support the given answer, say why in a few words. Never invent support.
Style of "why": simple English for B1 readers, neutral tone, no "you", no sentence numbers, no "answer key", no "transcript". Put words copied from the chosen sentences or the question in «...» exactly as written there, short pieces only, punctuation outside. A quoted piece must fit the grammar of the sentence around it: write that he offers talks to «youth groups», not that he «speak to youth groups». Never use other quotation marks.
Return JSON: {"<question number>": {"s": [..], "fix": {}, "why": "...", "doubt": ""}, ...} with every question.`

const review = `You check answer explanations for an IELTS Listening practice site. You get a recording as numbered sentences (speech recognition, names may be misspelt) and, for every question, the correct answer, the evidence sentence numbers "s" and the explanation "why".
Report only real faults:
- the evidence sentences do not prove the answer, or a clearly better sentence exists (name its number);
- "why" says something the recording does not say, or gets its meaning wrong;
- "why" does not in fact explain why this answer is right;
- the given answer itself is not supported by the recording (start the text with "KEY:").
For questions about a map the picture is not shown to you: do not report that the letter cannot be checked.
Do not report style. Return JSON: {"<question number>": "the fault in one sentence", ...} with ONLY the faulty ones, or {}.`

async function ask(system, user) {
  const r = await openai.chat.completions.create({
    model: 'gpt-6-luna', reasoning_effort: 'medium', max_completion_tokens: 24000, response_format: { type: 'json_object' },
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
  })
  usage.in += r.usage.prompt_tokens; usage.out += r.usage.completion_tokens
  return JSON.parse(r.choices[0].message.content)
}

async function section(k) {
  const [t, sec] = k.split('-').map(Number)
  const list = sentencesOf(load(`${k}.json`).lines), body = list.map(s => `${s.id}: ${s.text}`).join('\n')
  const questions = readable(db.filter(q => q.title === `Listening Test ${t}` && q.sec === sec))
  let todo = questions.filter(q => !(saved[q.id]?.key === q.key && saved[q.id].ok))
  const faults = {}
  for (let round = 0; todo.length && round < 4; round++) {
    const got = await ask(write, `RECORDING\n${body}\n\nQUESTIONS\n${JSON.stringify(todo.map(q => ({ number: q.n, question: q.question, options: q.options, answer: q.answer, ...(q.map ? { about: 'a letter on a map that is not shown; explain the directions the speaker gives' } : {}), ...(faults[q.n] ? { previous: saved[q.id].why, previous_s: saved[q.id].s, fault_to_fix: faults[q.n] } : {}) })))}`)
    const fresh = []
    for (const q of todo) {
      const g = got[q.n], base = { at: `${k} Q${q.n}`, key: q.key, answer: q.answer, question: q.question }
      if (typeof g?.why !== 'string' || !Array.isArray(g.s)) { faults[q.n] = 'missing'; saved[q.id] = { ...base, s: [], quotes: [], why: '', ok: false, fault: 'missing' }; continue }
      const s = [...new Set(g.s.map(Number))].sort((a, b) => a - b), bad = []
      const quotes = s.map(id => {
        const text = list.find(x => x.id === id)?.text ?? '', fixed = g.fix?.[id]
        if (typeof fixed !== 'string' || fixed === text) return text
        if (smallFix(text, fixed)) return fixed.trim()
        bad.push('"fix" changes more than a misheard word'); return text
      })
      const note = { ...base, s, quotes, from: list.find(x => x.id === s[0])?.from ?? 0, why: tidy(g.why) }
      bad.push(...problemsOf(q, note, list))
      if (g.doubt) bad.push(`doubt: ${g.doubt}`)
      faults[q.n] = bad.join('; ')
      saved[q.id] = { ...note, ok: false, fault: faults[q.n] }
      // Not a fault (a number can be spoken in another form), but worth a look by a person.
      if (q.type === 'fill_blank' && !q.map && !q.options && !q.key.split(/\/+/).some(a => letters(quotes.join(' ')).includes(letters(a.replace(/\(.*?\)/g, ''))))) saved[q.id].look = true
      if (!bad.length) fresh.push(q)
    }
    if (fresh.length) {
      const found = await ask(review, `RECORDING\n${body}\n\nQUESTIONS\n${JSON.stringify(fresh.map(q => ({ number: q.n, question: q.question, options: q.options, answer: q.answer, map: q.map, s: saved[q.id].s, why: saved[q.id].why })))}`)
      for (const q of fresh) { const f = found[q.n]; faults[q.n] = f ? String(f) : ''; Object.assign(saved[q.id], { ok: !f, fault: faults[q.n] }) }
    }
    todo = todo.filter(q => faults[q.n])
  }
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const jobs = [...new Set(db.map(q => `${q.title.split(' ').pop().padStart(2, '0')}-${q.sec}`))].filter(k => filter.test(k) && existsSync(`${dir}/${k}.json`))
  await Promise.all(Array.from({ length: 8 }, async () => { for (let k; (k = jobs.shift());) { try { await section(k) } catch (e) { console.error(k, e.message.slice(0, 120)) } writeFileSync(`${dir}/notes.json`, JSON.stringify(saved, null, 1)) } }))
  const all = Object.values(saved), open = all.filter(n => !n.ok)
  console.log(usage, `$${(usage.in * 0.1e-6 + usage.out * 0.5e-6).toFixed(4)}`, all.length, 'notes,', open.length, 'open')
  for (const n of open) console.log(`${n.at} [${n.answer}] ${n.fault}`)
}
