// Measures speech and pauses straight from a 16-bit PCM WAV (what the Speaking
// page uploads). The transcription model no longer returns word timestamps, and
// silence is visible in the sound itself.

export interface SpeechTiming {
  duration_ms: number
  /** From the first to the last sound of speech; 0 when the clip is silent. */
  span_ms: number
  pause_count: number
  pause_total_ms: number
}

const FRAME_S = 0.02
// Long enough to ignore gaps between words, short enough to catch a real stall.
const PAUSE_S = 0.6
// Shorter sounds than this are clicks, not speech.
const MIN_SOUND_FRAMES = 3
// Quieter than this (dBFS) is never speech, even in an otherwise silent clip.
const SILENCE_DB = -55

function readPcm(buf: Buffer): { rate: number; pcm: Buffer } | null {
  if (buf.length < 44 || buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WAVE') return null
  let rate = 0
  for (let at = 12; at + 8 <= buf.length;) {
    const id = buf.toString('latin1', at, at + 4)
    const size = buf.readUInt32LE(at + 4)
    const body = at + 8
    if (id === 'fmt ') {
      if (body + 16 > buf.length) return null
      const isMonoPcm16 = buf.readUInt16LE(body) === 1 && buf.readUInt16LE(body + 2) === 1 && buf.readUInt16LE(body + 14) === 16
      rate = buf.readUInt32LE(body + 4)
      if (!isMonoPcm16 || rate < 8000) return null
    } else if (id === 'data') {
      return rate ? { rate, pcm: buf.subarray(body, Math.min(buf.length, body + size)) } : null
    }
    at = body + size + (size & 1)
  }
  return null
}

/** Null when the file is not mono 16-bit PCM WAV: timing is then simply unknown. */
export function measureSpeech(buf: Buffer): SpeechTiming | null {
  const wav = readPcm(buf)
  if (!wav) return null
  const samples = wav.pcm.length >> 1
  const frame = Math.round(wav.rate * FRAME_S)
  const db: number[] = []
  for (let i = 0; i + frame <= samples; i += frame) {
    let sum = 0
    for (let j = i; j < i + frame; j++) {
      const v = wav.pcm.readInt16LE(j * 2) / 32768
      sum += v * v
    }
    db.push(10 * Math.log10(sum / frame + 1e-10))
  }
  const silent = { duration_ms: Math.round((samples / wav.rate) * 1000), span_ms: 0, pause_count: 0, pause_total_ms: 0 }
  if (!db.length) return silent

  // The threshold adapts to the room and the microphone: between the quiet
  // floor and the loud parts of this very recording.
  const sorted = [...db].sort((a, b) => a - b)
  const at = (p: number) => sorted[Math.floor((sorted.length - 1) * p)]
  const floor = at(0.1), loud = at(0.95)
  const threshold = Math.max(SILENCE_DB, loud - 35, floor + (loud - floor) * 0.35)

  const runs: { sound: boolean; frames: number }[] = []
  const push = (sound: boolean, frames: number) => {
    const last = runs[runs.length - 1]
    if (last?.sound === sound) last.frames += frames
    else runs.push({ sound, frames })
  }
  for (let i = 0; i < db.length;) {
    const sound = db[i] > threshold
    let j = i
    while (j < db.length && db[j] > threshold === sound) j++
    push(sound && j - i >= MIN_SOUND_FRAMES, j - i)
    i = j
  }
  while (runs.length && !runs[0].sound) runs.shift()
  while (runs.length && !runs[runs.length - 1].sound) runs.pop()
  if (!runs.length) return silent

  const pauses = runs.filter(r => !r.sound && r.frames * FRAME_S > PAUSE_S)
  const ms = (frames: number) => Math.round(frames * FRAME_S * 1000)
  return {
    ...silent,
    span_ms: ms(runs.reduce((n, r) => n + r.frames, 0)),
    pause_count: pauses.length,
    pause_total_ms: ms(pauses.reduce((n, r) => n + r.frames, 0)),
  }
}
