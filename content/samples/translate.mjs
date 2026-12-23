// node --env-file=.env.local content/samples/translate.mjs
import { readSamples } from './check.mjs'
import { translateAll } from '../translate.mjs'
const { samples } = readSamples()
const { failed, usage, fixed } = await translateAll(samples.flatMap(s => s.points.map(p => p.note.en)), new URL('notes.json', import.meta.url))
console.log(usage, failed.length ? failed.join('\n') : 'all notes translated')
for (const f of fixed) console.log(f.join('\n   '))
