// Small SVG helpers for original IELTS Writing Task 1 figures (static, white background).
export const C = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17']
const INK = '#191919', INK2 = '#555', GRID = '#e7e7e7', AXIS = '#9a9a9a'
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
export const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size ?? 14}" text-anchor="${o.a ?? 'start'}" fill="${o.fill ?? INK}"${o.b ? ' font-weight="700"' : ''}${o.i ? ' font-style="italic"' : ''}${o.rot ? ` transform="rotate(${o.rot} ${x} ${y})"` : ''}>${esc(s)}</text>`
export const ML = (x, y, lines, o = {}) => lines.map((l, i) => T(x, y + i * (o.lh ?? 17), l, o)).join('')
export const R = (x, y, w, h, o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.r ?? 0}" fill="${o.fill ?? '#fff'}" stroke="${o.stroke ?? 'none'}" stroke-width="${o.sw ?? 1.5}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`
export const L = (x1, y1, x2, y2, o = {}) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${o.stroke ?? INK2}" stroke-width="${o.sw ?? 1.5}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.arrow ? ' marker-end="url(#arr)"' : ''}/>`
export const P = (d, o = {}) => `<path d="${d}" fill="${o.fill ?? 'none'}" stroke="${o.stroke ?? INK2}" stroke-width="${o.sw ?? 1.5}" stroke-linejoin="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.arrow ? ' marker-end="url(#arr)"' : ''}/>`
export const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="Arial, Helvetica, sans-serif"><defs><marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${INK2}"/></marker></defs><rect width="${w}" height="${h}" fill="#fff"/>${body}</svg>\n`

const mark = (i, x, y) => { const c = C[i], s = ' stroke="#fff" stroke-width="1.5"'; return [`<circle cx="${x}" cy="${y}" r="5" fill="${c}"${s}/>`, `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" fill="${c}"${s}/>`, `<path d="M${x} ${y - 6} L${x + 6} ${y + 5} L${x - 6} ${y + 5} z" fill="${c}"${s}/>`, `<path d="M${x} ${y - 7} L${x + 7} ${y} L${x} ${y + 7} L${x - 7} ${y} z" fill="${c}"${s}/>`][i % 4] }
export function legend(names, x, y, line = false) { let out = '', cx = x; names.forEach((n, i) => { out += line ? L(cx, y - 4, cx + 26, y - 4, { stroke: C[i], sw: 2.5 }) + mark(i, cx + 13, y - 4) : R(cx, y - 12, 14, 14, { fill: C[i], r: 2 }); cx += line ? 33 : 20; out += T(cx, y, n); cx += n.length * 7.3 + 24 }); return out }
const axes = (b, max, step, fmt, yTitle) => { let o = ''; const [x, y, w, h] = b; for (let v = 0; v <= max + 1e-9; v += step) { const yy = y + h - (v / max) * h; o += L(x, yy, x + w, yy, { stroke: v ? GRID : AXIS, sw: 1 }) + T(x - 8, yy + 5, fmt(v), { a: 'end', size: 13, fill: INK2 }) } return o + T(x - 44, y - 16, yTitle, { size: 13, fill: INK2 }) }

export function lineChart({ box, title, xs, series, max, step, unit = '', yTitle, xTitle, projectFrom, xEven }) {
  const [x, y, w, h] = box; let o = title ? T(x + w / 2, y - 42, title, { a: 'middle', b: 1, size: 15 }) : ''
  o += axes(box, max, step, (v) => v + unit, yTitle)
  const nums = xs.map(Number), px = (i) => xEven ? x + (w * i) / (xs.length - 1) : x + w * (nums[i] - nums[0]) / (nums.at(-1) - nums[0]), py = (v) => y + h - (v / max) * h
  if (projectFrom != null) o += R(px(projectFrom), y, x + w - px(projectFrom), h, { fill: '#f3f3f3' }) + T((px(projectFrom) + x + w) / 2, y + 16, 'Projected', { a: 'middle', size: 13, i: 1, fill: INK2 }) + axes(box, max, step, () => '', '')
  xs.forEach((v, i) => { o += L(px(i), y + h, px(i), y + h + 5, { stroke: AXIS, sw: 1 }) + T(px(i), y + h + 21, v, { a: 'middle', size: 13, fill: INK2 }) })
  if (xTitle) o += T(x + w / 2, y + h + 44, xTitle, { a: 'middle', size: 13, fill: INK2 })
  series.forEach((s, k) => { const pt = s.data.map((v, i) => [px(i), py(v)]); const cut = projectFrom ?? pt.length - 1
    o += P('M' + pt.slice(0, cut + 1).map((p) => p.join(' ')).join(' L'), { stroke: C[k], sw: 2.5 })
    if (projectFrom != null) o += P('M' + pt.slice(cut).map((p) => p.join(' ')).join(' L'), { stroke: C[k], sw: 2.5, dash: '7 5' })
    o += pt.map((p) => mark(k, ...p)).join('') })
  return o
}
export function groupBars({ box, title, cats, series, max, step, unit = '', yTitle, values, colors }) {
  const [x, y, w, h] = box; let o = title ? T(x + w / 2, y - 42, title, { a: 'middle', b: 1, size: 15 }) : ''
  o += axes(box, max, step, (v) => v + unit, yTitle); const gw = w / cats.length, bw = Math.min(38, (gw * 0.78) / series.length)
  cats.forEach((c, i) => { const cx = x + gw * (i + 0.5), x0 = cx - (bw * series.length) / 2
    series.forEach((s, k) => { const v = s.data[i], hh = (v / max) * h; o += R(x0 + k * bw + 1, y + h - hh, bw - 2, hh, { fill: (colors ?? C)[k], r: 2 }) + (values ? T(x0 + k * bw + bw / 2, y + h - hh - 6, v, { a: 'middle', size: 12 }) : '') })
    o += T(cx, y + h + 21, c, { a: 'middle', size: 13 }) })
  return o + L(x, y + h, x + w, y + h, { stroke: AXIS, sw: 1 })
}
export function stacked({ box, cats, series, unit = '%' }) {
  const [x, y, w, h] = box, gh = h / cats.length, bh = Math.min(44, gh * 0.66); let o = ''
  for (let v = 0; v <= 100; v += 20) o += L(x + (w * v) / 100, y, x + (w * v) / 100, y + h, { stroke: GRID, sw: 1 }) + T(x + (w * v) / 100, y + h + 20, v + unit, { a: 'middle', size: 13, fill: INK2 })
  cats.forEach((c, i) => { let acc = 0; const yy = y + gh * (i + 0.5) - bh / 2; o += T(x - 12, yy + bh / 2 + 5, c, { a: 'end' }); series.forEach((s, k) => { const v = s.data[i], xx = x + (w * acc) / 100, ww = (w * v) / 100; o += R(xx + 1, yy, ww - 2, bh, { fill: C[k], r: 2 }) + T(xx + ww / 2, yy + bh / 2 + 5, v, { a: 'middle', size: 13, fill: k === 3 || k === 4 || k === 2 || k === 1 ? '#0b0b0b' : '#fff' }); acc += v }) })
  return o
}
export function pie({ cx, cy, r, title, parts }) {
  let a = -Math.PI / 2, o = T(cx, cy - r - 46, title, { a: 'middle', b: 1, size: 15 })
  parts.forEach(([, v], k) => { const b = a + (v / 100) * 2 * Math.PI, p = (t, rr) => [cx + rr * Math.cos(t), cy + rr * Math.sin(t)].map((n) => n.toFixed(1)).join(' '); o += P(`M${cx} ${cy} L${p(a, r)} A${r} ${r} 0 ${v > 50 ? 1 : 0} 1 ${p(b, r)} Z`, { fill: C[k], stroke: '#fff', sw: 2 }); const [lx, ly] = p((a + b) / 2, r + 20).split(' ').map(Number); o += T(lx, ly + 5, v + '%', { a: 'middle', size: 14 }); a = b })
  return o
}
export function table({ x, y, cols, rows, widths, head = 1, rh = 34, size = 14 }) {
  const W = widths.reduce((a, b) => a + b, 0), hh = rh * head + 8; let o = R(x, y, W, hh, { fill: '#ededed' }), cx = x
  cols.forEach((c, i) => { const ls = String(c).split('\n'); o += ML(i ? cx + widths[i] / 2 : cx + 10, y + hh / 2 + 5 - ((ls.length - 1) * 16) / 2, ls, { a: i ? 'middle' : 'start', b: 1, size, lh: 16 }); cx += widths[i] })
  rows.forEach((r, j) => { cx = x; const yy = y + hh + j * rh; r.forEach((c, i) => { o += T(i ? cx + widths[i] / 2 : cx + 10, yy + rh / 2 + 5, c, { a: i ? 'middle' : 'start', size, b: !i }); cx += widths[i] }) })
  const H = hh + rows.length * rh; for (let j = 0; j <= rows.length; j++) o += L(x, y + hh + j * rh, x + W, y + hh + j * rh, { stroke: '#bbb', sw: 1 })
  cx = x; for (const w of [0, ...widths]) { cx += w; o += L(cx, y, cx, y + H, { stroke: '#bbb', sw: 1 }) } return o + L(x, y, x + W, y, { stroke: '#bbb', sw: 1 })
}
export function box(x, y, w, h, lines, o = {}) { const ls = [].concat(lines); return R(x, y, w, h, { fill: o.fill ?? '#f4f8fd', stroke: o.stroke ?? '#257de0', r: o.r ?? 8, dash: o.dash }) + ML(x + w / 2, y + h / 2 + 5 - ((ls.length - 1) * 17) / 2, ls, { a: 'middle', size: o.size ?? 14, b: o.b }) }
export const badge = (n, x, y) => `<circle cx="${x}" cy="${y}" r="12" fill="#191919"/>` + T(x, y + 5, n, { a: 'middle', size: 13, b: 1, fill: '#fff' })
export const tree = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-2" y="4" width="4" height="9" fill="#8a6a4a"/><circle cx="0" cy="-3" r="10" fill="#7cb87c"/></g>`
export const house = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-9" y="-2" width="18" height="13" fill="#fff" stroke="#555" stroke-width="1.5"/><path d="M-12 -2 L0 -12 L12 -2 z" fill="#d98b6a" stroke="#555" stroke-width="1.5"/></g>`
export const compass = (x, y) => L(x, y + 26, x, y, { arrow: 1 }) + T(x, y - 6, 'N', { a: 'middle', b: 1 })
