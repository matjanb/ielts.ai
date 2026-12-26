'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { redirectToPaywallOn403 } from '@/lib/paywall'
import { newGame, opening, react, type BroGame, type BroMood } from './game'
import type { BroVerdict } from './memes'
import type { BroLang } from './words'

export type BroPhase = 'connecting' | 'bro' | 'you' | 'thinking' | 'over'
export type BroFailure = 'mic' | 'limit' | 'network'

interface ServerEvent {
  type: string
  delta?: string
  transcript?: string
  response?: { status?: string; output?: { type: string; name?: string; call_id?: string; arguments?: string }[] }
}

const SILENCE_MS = 14_000
/** Background noise can hide the end of an answer; take what was said by then. */
const MAX_ANSWER_MS = 20_000
const MAX_CALL_MS = 10 * 60_000

function parseVerdict(raw: string | undefined): BroVerdict {
  let verdict: unknown
  try { verdict = JSON.parse(raw ?? '{}').verdict } catch { /* treated as chatter below */ }
  return (['right', 'wrong', 'no_idea'] as const).find(v => v === verdict) ?? 'other'
}

/**
 * One round with Bro over WebRTC. Every turn is two requests to the model: a
 * silent verdict on the answer, then the line `game.ts` wrote for that verdict.
 * The microphone is off while Bro talks, so he never hears himself.
 */
export function useBroCall(lang: BroLang, spicy: boolean) {
  const [phase, setPhase] = useState<BroPhase>('connecting')
  const [failure, setFailure] = useState<BroFailure | null>(null)
  const [mood, setMood] = useState<BroMood>('calm')
  const [results, setResults] = useState<boolean[]>([])
  const [total, setTotal] = useState(0)
  const [broText, setBroText] = useState('')
  const [yourText, setYourText] = useState('')
  const [hearing, setHearing] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)

  useEffect(() => {
    let closed = false
    // One answer per turn: when a long one is cut off, the rest of it arrives as a second one.
    let answering = false
    let judging = false
    let finished = false
    let silences = 0
    let silenceTimer: ReturnType<typeof setTimeout> | undefined
    let mic: MediaStream | null = null
    let ctx: AudioContext | null = null
    const game: BroGame = newGame(lang, spicy)
    const pc = new RTCPeerConnection()
    const dc = pc.createDataChannel('oai-events')
    const audioEl = audioRef.current

    const send = (event: object) => { if (dc.readyState === 'open') dc.send(JSON.stringify(event)) }
    const listen = (on: boolean) => mic?.getTracks().forEach(t => { t.enabled = on })

    const close = () => {
      if (closed) return
      closed = true
      clearTimeout(silenceTimer)
      clearTimeout(maxTimer)
      mic?.getTracks().forEach(t => t.stop())
      dc.close()
      pc.close()
      ctx?.close().catch(() => {})
      analyserRef.current = null
      if (audioEl) audioEl.srcObject = null
    }
    const fail = (kind: BroFailure) => { if (!closed) { close(); setFailure(kind) } }
    const finish = () => { if (!closed) { close(); setPhase('over') } }
    const maxTimer = setTimeout(finish, MAX_CALL_MS)

    const speak = () => {
      listen(false)
      setPhase('thinking')
      setBroText('')
      send({ type: 'response.create', response: { tool_choice: 'none' } })
    }
    const stage = (text: string) => {
      send({ type: 'conversation.item.create', item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] } })
      speak()
    }
    /** Moves the game on and returns what Bro has to say about it. */
    const score = (verdict: BroVerdict): string => {
      const line = react(game, verdict)
      setMood(game.mood)
      if (verdict !== 'other') setResults(r => [...r, verdict === 'right'])
      finished = game.index >= game.words.length
      return line
    }
    const yourTurn = () => {
      send({ type: 'input_audio_buffer.clear' })
      listen(true)
      answering = true
      setYourText('')
      setPhase('you')
      silenceTimer = setTimeout(() => {
        // Two silences in a row: nobody is there, stop paying for the call.
        if (++silences >= 2) { finish(); return }
        answering = false
        stage(`[The student stays silent.] ${score('no_idea')}`)
      }, SILENCE_MS)
    }

    const onEvent = (e: ServerEvent) => {
      switch (e.type) {
        case 'input_audio_buffer.speech_started':
          if (!answering) break
          clearTimeout(silenceTimer)
          silences = 0
          setHearing(true)
          silenceTimer = setTimeout(() => send({ type: 'input_audio_buffer.commit' }), MAX_ANSWER_MS)
          break
        case 'input_audio_buffer.speech_stopped': setHearing(false); break
        case 'input_audio_buffer.committed':
          if (!answering) break
          answering = false
          judging = true
          clearTimeout(silenceTimer)
          setHearing(false)
          listen(false)
          setPhase('thinking')
          // Text only, so no filler phrase is spoken before the verdict.
          send({ type: 'response.create', response: { output_modalities: ['text'], tool_choice: { type: 'function', name: 'react' } } })
          break
        case 'conversation.item.input_audio_transcription.completed':
          // Joined, so the tail of a cut answer does not replace it on screen.
          if (e.transcript?.trim()) setYourText(text => `${text} ${e.transcript}`.trim())
          break
        case 'output_audio_buffer.started': setPhase('bro'); break
        case 'response.output_audio_transcript.done':
          if (e.transcript) setBroText(text => `${text} ${e.transcript}`.trim())
          break
        case 'output_audio_buffer.stopped': if (finished) finish(); else yourTurn(); break
        case 'response.done': {
          if (e.response?.status === 'failed') { fail('network'); break }
          const call = e.response?.output?.find(o => o.type === 'function_call')
          if (!judging) break
          judging = false
          const line = score(parseVerdict(call?.arguments))
          if (!call?.call_id) { stage(line); break }
          send({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: call.call_id, output: line } })
          speak()
          break
        }
      }
    }

    ;(async () => {
      try {
        mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      } catch { fail('mic'); return }
      if (closed) { mic.getTracks().forEach(t => t.stop()); return }
      setTotal(game.words.length)
      listen(false)
      try {
        ctx = new AudioContext()
        await ctx.resume().catch(() => {})
        pc.ontrack = ev => {
          if (audioEl) audioEl.srcObject = ev.streams[0]
          if (!ctx) return
          const analyser = ctx.createAnalyser()
          analyser.fftSize = 256
          ctx.createMediaStreamSource(ev.streams[0]).connect(analyser)
          analyserRef.current = analyser
        }
        pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') fail('network') }
        pc.addTrack(mic.getTracks()[0], mic)
        dc.onmessage = ev => { try { onEvent(JSON.parse(ev.data)) } catch (err) { console.error('[bro]', err) } }
        dc.onopen = () => stage(opening(game))

        await pc.setLocalDescription(await pc.createOffer())
        const res = await fetch('/api/ai/bro/realtime', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sdp: pc.localDescription?.sdp, lang, spicy }),
        })
        if (redirectToPaywallOn403(res)) { close(); return }
        if (!res.ok) { fail(res.status === 429 ? 'limit' : 'network'); return }
        const sdp = await res.text()
        if (!closed) await pc.setRemoteDescription({ type: 'answer', sdp })
      } catch { fail('network') }
    })()

    return close
  }, [lang, spicy])

  const level = useCallback(() => {
    const analyser = analyserRef.current
    if (!analyser) return 0
    const buf = new Uint8Array(analyser.fftSize)
    analyser.getByteTimeDomainData(buf)
    let sum = 0
    for (const v of buf) sum += ((v - 128) / 128) ** 2
    return Math.min(1, Math.sqrt(sum / buf.length) * 4)
  }, [])

  return { phase, failure, mood, results, total, broText, yourText, hearing, audioRef, level }
}
