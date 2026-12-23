// Reads content/samples/NN.txt, checks the samples and (with --grade) runs them
// through the site's own examiner.
//   node content/samples/check.mjs                      format, quotes, lengths
//   node --env-file=.env.local content/samples/check.mjs --grade 21 22 [--runs=2] [--new]
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import figures from './references.mjs'
const here = new URL('.', import.meta.url), root = fileURLToPath(new URL('../..', import.meta.url))
const CRITERIA = ['task', 'coherence', 'lexical', 'grammar']
const words = s => s.trim().split(/\s+/).length

function essay(raw, where, problems) {
  const marks = {}
  let text = '', rest = raw.trim(), m
  while ((m = /\{(\d)\|([^{}]*)\}/.exec(rest))) {
    text += rest.slice(0, m.index) + m[2]
    if (marks[m[1]]) problems.push(`${where}: mark ${m[1]} twice`)
    marks[m[1]] = m[2]
    rest = rest.slice(m.index + m[0].length)
  }
  text += rest
  if (/[{}|]/.test(text)) problems.push(`${where}: stray mark`)
  for (const [n, q] of Object.entries(marks)) if (text.split(q).length !== 2) problems.push(`${where}: quote ${n} is not unique`)
  return { text, marks }
}

export function readSamples(only) {
  const problems = [], samples = []
  for (const f of readdirSync(here).filter(f => /^\d+\.txt$/.test(f)).sort()) {
    const number = parseInt(f)
    if (only?.length && !only.includes(number)) continue
    for (const block of readFileSync(new URL(f, here), 'utf8').split(/^== /m).slice(1)) {
      const task = block[0], id = `${number}.${task}`
      const [, low, high, why] = block.split(/^-- (?:6\.0|7\.5|why)\n/m)
      const a = essay(low, `${id} 6.0`, problems), b = essay(high, `${id} 7.5`, problems)
      const points = why.trim().split('\n').map(line => {
        const [, n, criterion, note] = /^(\d) (\w+) \| (.+)$/.exec(line) ?? []
        if (!CRITERIA.includes(criterion)) problems.push(`${id}: bad line "${line.slice(0, 50)}"`)
        if (!a.marks[n] || !b.marks[n]) problems.push(`${id}: point ${n} has no quote`)
        return { criterion, low: a.marks[n], high: b.marks[n], note: { en: note } }
      })
      if (points.length < 3 || points.length > 5) problems.push(`${id}: ${points.length} points`)
      if (Object.keys(a.marks).length !== points.length || Object.keys(b.marks).length !== points.length) problems.push(`${id}: a mark without a point`)
      const min = task === '1' ? 150 : 250
      for (const [band, t] of [['6.0', a.text], ['7.5', b.text]]) if (words(t) < min) problems.push(`${id} ${band}: ${words(t)} words`)
      samples.push({ id, number, task, low: a.text, high: b.text, points })
    }
  }
  return { samples, problems }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), only = args.filter(a => /^\d+$/.test(a)).map(Number)
  const { samples, problems } = readSamples(only)
  console.log(samples.map(s => `${s.id}: ${words(s.low)}/${words(s.high)}`).join('  '))
  console.log(problems.length ? problems.join('\n') : 'no problems')
  if (args.includes('--grade')) {
    registerHooks({ resolve(spec, ctx, next) {
      if (spec === 'server-only') return { url: 'data:text/javascript,', shortCircuit: true }
      if (spec.startsWith('@/')) return { url: pathToFileURL([root + spec.slice(2) + '.ts', root + spec.slice(2) + '/index.ts'].find(existsSync)).href, shortCircuit: true }
      return next(spec, ctx)
    } })
    const { gradeWriting } = await import('../../lib/ielts/writingGrader.server.ts')
    const tasks = JSON.parse(readFileSync(new URL('tasks.json', here)))
    const file = new URL('grades.json', here), grades = existsSync(file) ? JSON.parse(readFileSync(file)) : {}
    const runs = Number(args.find(a => a.startsWith('--runs='))?.slice(7) ?? 1)
    const show = args.includes('--why')
    const bands = args.includes('--low') ? ['low'] : args.includes('--high') ? ['high'] : ['low', 'high']
    // --new: only essays that have no grades for their present wording.
    const fresh = args.includes('--new')
    const jobs = samples.flatMap(s => bands.filter(b => !fresh || grades[`${s.id} ${b}`]?.text !== s[b])
      .flatMap(band => Array.from({ length: runs }, () => ({ s, band }))))
    const next = async () => {
      for (let job; (job = jobs.shift());) {
        const { s, band } = job, t = tasks[s.id]
        const { scored: g, feedback } = await gradeWriting({ content: s[band], taskType: s.task, prompt: t.prompt, reference: t.reference ?? (s.task === '1' ? figures[s.number] : null) })
        const key = `${s.id} ${band}`
        // A grade belongs to one wording: rewriting the essay starts again.
        if (grades[key]?.text !== s[band]) grades[key] = { text: s[band], bands: [] }
        grades[key].bands.push(g.band_score)
        const line = `${key}  ${g.band_score}  (${g.task_achievement} ${g.coherence_cohesion} ${g.lexical_resource} ${g.grammatical_accuracy})`
        console.log(show ? `${line}\n   ${Object.values(feedback.criteria).map(c => c.evidence.slice(0, 260)).join('\n   ')}` : line)
      }
    }
    await Promise.all(Array.from({ length: 24 }, next))
    writeFileSync(file, JSON.stringify(grades, null, 1))
  }
}
