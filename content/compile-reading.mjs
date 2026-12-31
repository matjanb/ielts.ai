// Compiles content/reading/*.txt into rows and checks every answer key.
// Usage: node content/compile-reading.mjs [outfile.json]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const words = s => s.trim().split(/\s+/).filter(Boolean).length
const TF = '[Do the following statements agree with the information given in the passage? Write TRUE if the statement agrees with the information, FALSE if the statement contradicts the information, NOT GIVEN if there is no information on this.] '
const YN = '[Do the following statements agree with the claims of the writer? Write YES if the statement agrees with the claims of the writer, NO if the statement contradicts the claims of the writer, NOT GIVEN if it is impossible to say what the writer thinks about this.] '
const NUMBERS = Object.fromEntries('zero one two three four five six seven eight nine ten eleven twelve'.split(' ').map((w, i) => [i, w]))
const HOW = { notes: 'Complete the notes below.', summary: 'Complete the summary below.', sentences: 'Complete the sentences below.', table: 'Complete the table below.', 'flow-chart': 'Complete the flow-chart below.', questions: 'Answer the questions below.' }

export function compile(file) {
  const n = Number(file.match(/(\d+)\.txt$/)[1])
  const errs = []
  const E = m => errs.push(`${n}: ${m}`)
  const lines = readFileSync(file, 'utf8').split('\n').map(l => l.trim()).filter(Boolean)
  const passages = []
  let p, block
  for (const l of lines) {
    if (l.startsWith('### ')) { const [d, t] = l.slice(4).split(' | '); p = { difficulty: d, title: t, body: [], blocks: [] }; passages.push(p); block = null }
    else if (l.startsWith('@')) { block = { head: l.slice(1), lines: [] }; p.blocks.push(block) }
    else if (block) block.lines.push(l)
    else p.body.push(l)
  }
  let num = 0
  const sections = passages.map((p, pi) => {
    const [standfirst, ...paras] = p.body
    const at = `P${pi + 1}`
    const text = [p.title, standfirst, ...paras].join('\n')
    const body = paras.join('\n')
    const lettered = /^A\s+[A-Z]/.test(paras[0]) && /^B\s/.test(paras[1])
    const paraOf = {}
    if (lettered) paras.forEach((x, i) => { const L = 'ABCDEFGH'[i]; if (!x.startsWith(L + ' ')) E(`${at} paragraph ${i} should start with ${L}`); paraOf[L] = x })
    else if (paras.some(x => /^[A-H]\s{1,3}[A-Z]/.test(x))) E(`${at} a paragraph would be shown as lettered`)
    const wc = words(body)
    if (wc < 690 || wc > 1000) E(`${at} has ${wc} words`)
    const qs = []
    const add = (type, q, a, ev, extra = {}) => {
      num++
      const frags = ev.split(' ^^ ')
      for (const f of frags) if (!body.includes(f)) E(`Q${num} evidence not in text: "${f}"`)
      if (extra.para && !paraOf[extra.para]?.includes(ev)) E(`Q${num} evidence is not in paragraph ${extra.para}`)
      const evidence = frags.map(f => sentence(body, f)).join(' … ')
      qs.push({ n: num, type, text: q.replace('___', `___ (${num})`), answer: a, evidence, ...(extra.sub ? { sub: extra.sub } : {}) })
    }
    const split = l => { const m = l.match(/^(.*?) ?=> (.+?) ~ (.+)$/); if (!m) { E(`${at} cannot read line: ${l}`); return ['', '', ''] } return m.slice(1) }
    for (const b of p.blocks) {
      const kind = b.head.split(' ')[0]
      if (kind === 'TFNG' || kind === 'YNNG') {
        const ok = kind === 'TFNG' ? ['TRUE', 'FALSE', 'NOT GIVEN'] : ['YES', 'NO', 'NOT GIVEN']
        const seen = new Set()
        for (const l of b.lines) { const [q, a, ev] = split(l); if (!ok.includes(a)) E(`${at} bad answer ${a}`); seen.add(a); add('true_false', (kind === 'TFNG' ? TF : YN) + q, a, ev) }
        if (seen.size < 3) E(`${at} ${kind} uses only ${[...seen]}`)
      } else if (kind === 'GAP') {
        const [limit, how, title] = b.head.slice(4).split(' | ')
        if (!HOW[how]) E(`${at} unknown gap kind ${how}`)
        const max = limit.startsWith('ONE WORD') ? 1 : limit.includes('THREE') ? 3 : 2
        const num_ = limit.includes('NUMBER')
        const intro = `[${HOW[how]} ${how === 'questions' ? `Choose ${limit} from the passage for each answer.` : `Choose ${limit} from the passage for each answer.`}${title ? ` ${title}` : ''}] `
        const used = new Set()
        for (const l of b.lines) {
          const [q, a, ev] = split(l)
          if (how !== 'questions' && q.split('___').length !== 2) E(`${at} gap missing: ${q}`)
          for (const alt of a.split(' // ')) {
            const plain = alt.replace(/\([^)]*\)/g, '').split('/')[0].trim() // "colour/color": the passage has the first
            if (words(plain) > max && !(num_ && words(plain) <= max + 1)) E(`${at} answer over the limit: ${alt}`)
            const inText = NUMBERS[plain] ?? plain // "9" is allowed where the passage says "nine"
            if (!new RegExp(`(^|[^A-Za-z])${inText.replace(/[.*+?^$()|[\]\\]/g, '\\$&')}([^A-Za-z]|$)`, 'i').test(body)) E(`${at} answer not in the text: ${alt}`)
            if (new RegExp(`\\b${plain.replace(/[.*+?^$()|[\]\\]/g, '\\$&')}\\b`, 'i').test(q)) E(`${at} the question gives the answer away: ${q}`)
          }
          if (!ev.split(' ^^ ').some(f => sentence(body, f).toLowerCase().includes(a.split(' // ')[0].replace(/\([^)]*\)/g, '').split('/')[0].trim().toLowerCase()))) E(`${at} evidence sentence lacks the answer ${a}`)
          if (used.has(a)) E(`${at} answer used twice: ${a}`)
          used.add(a)
          add('fill_blank', intro + q, a, ev)
        }
      } else if (kind === 'MC' || kind === 'TWO') {
        let stem = '', opts = []
        for (const l of b.lines) {
          if (/^[A-F]\) /.test(l)) { opts.push(l); if (/[A-H]\)/.test(l.slice(2))) E(`${at} option breaks parsing: ${l}`) }
          else if (l.startsWith('=> ')) {
            const [, a, ev] = l.match(/^=> (\S+) ~ (.+)$/) ?? []
            if (!a) { E(`${at} cannot read ${l}`); continue }
            const q = `${stem} ${opts.join(' ')}`
            if (kind === 'MC') {
              if (opts.length !== 4 || !'ABCD'.includes(a)) E(`${at} MC needs 4 options: ${stem}`)
              add('multiple_choice', `[Choose the correct letter, A, B, C or D.] ${q}`, a, ev)
            } else {
              if (opts.length !== 5) E(`${at} TWO needs 5 options`)
              const [x, y] = a.split(','); if (!(x < y)) E(`${at} TWO answers must ascend`)
              const [e1, e2] = ev.split(' ^^ '); if (!e2) E(`${at} TWO needs two proofs`)
              add('multiple_choice', `[Choose TWO letters, A-E.] ${q}`, x, e1); add('multiple_choice', `[Choose TWO letters, A-E.] ${q}`, y, e2 ?? e1)
            }
            opts = []; stem = ''
          } else stem = l.replace(/^Q: /, '')
        }
      } else if (kind === 'HEAD') {
        const list = b.lines.filter(l => /^[ivx]+=/.test(l)), rows = b.lines.filter(l => !/^[ivx]+=/.test(l))
        const keys = list.map(l => l.split('=')[0]), used = new Set()
        if (list.length < rows.length + 2) E(`${at} headings need two spares`)
        for (const l of rows) {
          const [q, a, ev] = split(l)
          if (!keys.includes(a) || used.has(a)) E(`${at} heading ${a} missing or reused`)
          used.add(a)
          add('matching_headings', `[Choose the correct heading for each paragraph from the list of headings below. ${list.join(' ')}] Paragraph ${q}`, a, ev, { para: q })
        }
      } else if (kind === 'PARA') {
        const L = Object.keys(paraOf)
        for (const l of b.lines) {
          const [q, a, ev] = split(l)
          add('matching', `[Which paragraph contains the following information? Write the correct letter, A-${L.at(-1)}. NB You may use any letter more than once. ${L.map(x => `${x}=Paragraph ${x}`).join(' ')}] ${q}`, a, ev, { para: a })
        }
      } else if (kind === 'MATCH') {
        const opts = b.lines.filter(l => /^[A-J]=/.test(l)), rows = b.lines.filter(l => !/^[A-J]=/.test(l))
        const keys = opts.map(l => l[0])
        if (/\]/.test(b.head)) E(`${at} ] in instruction`)
        const used = []
        for (const l of rows) { const [q, a, ev] = split(l); if (!keys.includes(a)) E(`${at} bad letter ${a}`); used.push(a); add('matching', `[${b.head.slice(6)} ${opts.join(' ')}] ${q}`, a, ev) }
        if (!/more than once/.test(b.head) && new Set(used).size !== used.length) E(`${at} letter reused without NB`)
      } else E(`${at} unknown block ${b.head}`)
    }
    for (const q of qs) if ((q.text.match(/\]/g) ?? []).length > 1) E(`Q${q.n} has an extra ]`)
    return { number: pi + 1, title: p.title, difficulty: p.difficulty, passage: text, words: wc, questions: qs }
  })
  const counts = sections.map(s => s.questions.length)
  if (counts.join() !== '13,13,14') E(`question counts ${counts}`)
  const total = sections.reduce((a, s) => a + s.words, 0)
  if (total < 2150 || total > 2900) E(`total ${total} words`)
  // Letters and T/F/NG answers must not be lopsided.
  return { test: { number: n, sections, words: total }, errs }
}

/** The whole sentence around an evidence fragment. */
function sentence(body, frag) {
  const i = body.indexOf(frag); if (i < 0) return ''
  const stop = /[.?!]['"”)]?\s|\n/g
  let start = 0, m
  while ((m = stop.exec(body)) && m.index + m[0].length <= i) start = m.index + m[0].length
  stop.lastIndex = i + frag.length - 1
  m = stop.exec(body)
  return body.slice(start, m ? m.index + 1 : body.length).replace(/^[A-H] (?=[A-Z])/, '').trim()
}

export function compileAll() {
  const dir = join(here, 'reading')
  return readdirSync(dir).filter(f => f.endsWith('.txt')).sort().map(f => compile(join(dir, f)))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const all = compileAll()
  for (const { test, errs } of all) {
    console.log(`Test ${test.number}: ${test.sections.map(s => s.words).join('+')} = ${test.words} words, ${test.sections.map(s => s.questions.length).join('+')} questions${errs.length ? '' : ', OK'}`)
    errs.forEach(e => console.log('   ✗', e))
  }
  if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(all.map(a => a.test), null, 1))
  process.exit(all.some(a => a.errs.length) ? 1 : 0)
}
