// The one set of dot digits for every score board: the home page and the dashboard.
// Built like a clock display from straight strokes, two bubbles thick, with square
// corners: on a grid of bubbles curves and diagonals come out as uneven steps.
export const DIGIT_H = 14
const W = 8, STROKE = 2, GAP = 2, MID = (DIGIT_H - STROKE) / 2

// Strokes: a top, b/c right (upper, lower), d bottom, e/f left (lower, upper), g middle.
const STROKES: Record<string, string> = {
  '0': 'abcdef', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgecd', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '–': 'g',
}

function glyph(ch: string): { w: number; lit: (x: number, y: number) => boolean } {
  if (ch === '.') return { w: STROKE, lit: (_, y) => y >= DIGIT_H - STROKE }
  if (ch === '1') return { w: 4, lit: (x, y) => x >= 2 || y < STROKE }
  const s = STROKES[ch] ?? STROKES['–'], has = (k: string) => s.includes(k)
  return {
    w: W,
    lit: (x, y) => {
      const left = x < STROKE, right = x >= W - STROKE, upper = y < MID + STROKE, lower = y >= MID
      return (has('a') && y < STROKE) || (has('d') && y >= DIGIT_H - STROKE) || (has('g') && upper && lower)
        || (left && ((has('f') && upper) || (has('e') && lower))) || (right && ((has('b') && upper) || (has('c') && lower)))
    },
  }
}

/** The lit bubbles of `text`, as x,y pairs from its top left corner. The width is always even. */
export function dotText(text: string): { width: number; dots: [number, number][] } {
  const dots: [number, number][] = []
  let left = 0
  for (const ch of text) {
    const g = glyph(ch)
    for (let y = 0; y < DIGIT_H; y++) for (let x = 0; x < g.w; x++) if (g.lit(x, y)) dots.push([left + x, y])
    left += g.w + GAP
  }
  return { width: Math.max(0, left - GAP), dots }
}
