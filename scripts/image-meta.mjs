// Measures the pictures used in tests and makes a tiny copy of each, so a page can
// hold the right space and show a blurred preview before the picture arrives.
// Run after adding pictures:  node scripts/image-meta.mjs urls.txt   (one address per line;
// the drawings in public/writing are added by themselves). Writes lib/imageMeta.json.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const OUT = 'lib/imageMeta.json'
const meta = JSON.parse(readFileSync(OUT, 'utf8'))
const add = async (name, buf) => {
  const { width, height } = await sharp(buf).metadata()
  const tiny = await sharp(buf).flatten({ background: '#fff' }).resize(16).webp({ quality: 40 }).toBuffer()
  meta[name] = [width, height, `data:image/webp;base64,${tiny.toString('base64')}`]
}
for (const f of readdirSync('public/writing').filter(f => f.endsWith('.svg'))) await add(f, readFileSync(`public/writing/${f}`))
const urls = process.argv[2] ? readFileSync(process.argv[2], 'utf8').split('\n').filter(Boolean) : []
for (const u of urls) {
  const res = await fetch(encodeURI(decodeURI(u)))
  if (!res.ok) { console.error(res.status, u); continue }
  await add(decodeURIComponent(u.split('/').pop()), Buffer.from(await res.arrayBuffer()))
}
writeFileSync(OUT, JSON.stringify(meta, null, 1) + '\n')
console.log(Object.keys(meta).length, 'pictures')
