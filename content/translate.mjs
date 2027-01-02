// Translates short study notes from English into the site's other languages.
// Quotes in "..." are English material from the essay or the passage and must
// come back untouched; the script checks that and asks again when they don't.
// Results are cached by the English text, so only new or changed notes cost money.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import OpenAI from 'openai'

export const LANGS = { ru: 'Russian', kz: 'Kazakh (Cyrillic script)', uz: 'Uzbek (Latin script)', kg: 'Kyrgyz (Cyrillic script)' }
const quotes = s => [...s.matchAll(/"([^"]*)"/g)].map(m => m[1]).sort().join('|')
export const sameQuotes = (en, tr) => quotes(en) === quotes(tr)

// Small models sometimes slip into a neighbouring language (Kazakh -> Mongolian).
export function rightLanguage(lang, text) {
  const own = text.replace(/"[^"]*"/g, ''), count = re => (own.match(re) ?? []).length
  const cyr = count(/[а-яёәғқңөұүһі]/gi), lat = count(/[a-z]/gi)
  if (lang === 'uz') return lat > 0 && cyr === 0
  if (cyr < lat) return false
  if (lang === 'ru') return count(/[әғқңөұүһі]/gi) === 0
  // A one-line note has few letters of its own, so the usual share is not asked for.
  const short = cyr < 120
  if (lang === 'kz') return (short ? count(/[әғқңөұүһі]/gi) >= 1 : count(/[іғқұә]/gi) >= cyr * 0.03) && count(/э/gi) <= 2 + cyr * 0.01 && !/(байгаа|гэсэн|хэллэг|болно|өгүүлбэр|бичвэр|түвш|хариул|тайлбарлан|гийг |лдаг|даана|болох )/i.test(own)
  return count(/[іғқұәһ]/gi) === 0 && (short || count(/[өүң]/gi) >= 1)
}

const review = lang => `You are a strict ${lang} editor. You get study notes for IELTS students: {"id": {"en": "...", "tr": "..."}}, where "tr" is the ${lang} translation.
Return a JSON object with ONLY the ids whose translation has a real fault, each with a corrected full translation. Real faults: wrong language or words from another language, wrong or lost meaning, a sentence that a native speaker would find ungrammatical or hard to understand, a wrong grammar term.
Do not rewrite correct translations for style. Everything inside straight double quotes is English material: keep it exactly as in "en". If all are fine, return {}.`

const system = lang => `You translate short study notes for IELTS students into ${lang}.
Rules:
- Natural, simple ${lang} that a teenager understands. Translate the meaning, not word for word. No bureaucratic style.
- Address the student politely (ru "вы", kz "сіз", uz "siz", kg "сиз").
- Everything inside straight double quotes "..." is English material: copy it exactly, character by character, keep the straight double quotes and do not translate it. Do not add new straight double quotes.
- Keep band numbers (6.0, 7.5), figures and names as they are. Never add or drop information.
- English grammar terms get the usual ${lang} school term.
Input: a JSON object {"id": "note"}. Output: a JSON object with the same ids and the translated notes.`

export async function translateAll(notes, cacheUrl, { batch = 16, parallel = 24 } = {}) {
  const openai = new OpenAI({ timeout: 120_000, maxRetries: 2 })
  const cache = existsSync(cacheUrl) ? JSON.parse(readFileSync(cacheUrl)) : {}
  // Drop cached translations that break the rules, so they are made again.
  for (const n of Object.keys(cache)) for (const l of Object.keys(LANGS)) if (cache[n][l] && !(sameQuotes(n, cache[n][l]) && rightLanguage(l, cache[n][l]))) delete cache[n][l]
  const unique = [...new Set(notes)], usage = { in: 0, out: 0 }
  let failed = []
  for (let round = 0; round < 4; round++) {
    const jobs = []
    for (const lang of Object.keys(LANGS)) {
      const todo = unique.filter(n => !cache[n]?.[lang]), size = round ? 4 : batch
      for (let i = 0; i < todo.length; i += size) jobs.push({ lang, part: todo.slice(i, i + size) })
    }
    if (!jobs.length) break
    const work = async () => {
      for (let j; (j = jobs.shift());) {
        try {
          const r = await openai.chat.completions.create({
            model: 'gpt-6-luna', reasoning_effort: 'low', max_completion_tokens: 12000, response_format: { type: 'json_object' },
            messages: [{ role: 'system', content: system(LANGS[j.lang]) }, { role: 'user', content: JSON.stringify(Object.fromEntries(j.part.map((n, i) => [i, n]))) }],
          })
          usage.in += r.usage.prompt_tokens; usage.out += r.usage.completion_tokens
          const out = JSON.parse(r.choices[0].message.content)
          j.part.forEach((n, i) => { if (typeof out[i] === 'string' && out[i].trim() && sameQuotes(n, out[i]) && rightLanguage(j.lang, out[i])) (cache[n] ??= {})[j.lang] = out[i].trim() })
        } catch (e) { console.error(j.lang, e.message.slice(0, 100)) }
      }
    }
    await Promise.all(Array.from({ length: parallel }, work))
    writeFileSync(cacheUrl, JSON.stringify(cache, null, 1))
  }
  // Second look by a separate request that only searches for faults.
  const jobs = [], fixed = []
  for (const lang of Object.keys(LANGS)) {
    const todo = unique.filter(n => cache[n]?.[lang] && !cache[n].ok?.includes(lang))
    for (let i = 0; i < todo.length; i += batch) jobs.push({ lang, part: todo.slice(i, i + batch) })
  }
  const check = async () => {
    for (let j; (j = jobs.shift());) {
      try {
        const r = await openai.chat.completions.create({
          model: 'gpt-6-luna', reasoning_effort: 'low', max_completion_tokens: 12000, response_format: { type: 'json_object' },
          messages: [{ role: 'system', content: review(LANGS[j.lang]) }, { role: 'user', content: JSON.stringify(Object.fromEntries(j.part.map((n, i) => [i, { en: n, tr: cache[n][j.lang] }]))) }],
        })
        usage.in += r.usage.prompt_tokens; usage.out += r.usage.completion_tokens
        const out = JSON.parse(r.choices[0].message.content)
        j.part.forEach((n, i) => {
          const v = typeof out[i] === 'string' ? out[i].trim() : out[i]?.tr?.trim?.()
          if (v && v !== cache[n][j.lang] && sameQuotes(n, v) && rightLanguage(j.lang, v)) { fixed.push([j.lang, cache[n][j.lang], v]); cache[n][j.lang] = v }
          ;(cache[n].ok ??= []).push(j.lang)
        })
      } catch (e) { console.error('review', j.lang, e.message.slice(0, 100)) }
    }
  }
  await Promise.all(Array.from({ length: parallel }, check))
  writeFileSync(cacheUrl, JSON.stringify(cache, null, 1))
  for (const n of unique) for (const lang of Object.keys(LANGS)) if (!cache[n]?.[lang]) failed.push(`${lang}: ${n}`)
  return { cache, failed, usage, fixed }
}
