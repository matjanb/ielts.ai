import sharp from 'sharp'
import { readdirSync } from 'node:fs'
const dir = new URL('../../public/writing/', import.meta.url).pathname
await Promise.all(readdirSync(dir).map((f) => sharp(dir + f).png().toFile(`${process.argv[2]}/${f.replace('.svg', '.png')}`)))
