'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { redirectToPaywallOn403 } from '@/lib/paywall'
import { blobToWavSegments, type SpeechSegment } from '@/lib/utils/wavEncode'
import type { FluencyMetrics } from '@/lib/ielts/fluency'

export interface ExaminerEvent {
  type?: string
  transcript?: string
  item_id?: string
  error?: { message?: string }
  response?: { status?: string }
}

export interface CallRecording { audioPath?: string; fluencyMetrics: FluencyMetrics | null }

/**
 * The live voice call with the AI examiner: microphone, WebRTC connection,
 * recording of the candidate's speech, and the upload at the end. What is said
 * and when is up to the caller, through `onEvent` and `send`.
 */
export function useExaminerCall({ url, onEvent, onOpen }: {
  url: string
  onEvent: (event: ExaminerEvent) => void
  onOpen: (send: (event: object) => void) => void
}) {
  const [connected, setConnected] = useState(false)
  const [failure, setFailure] = useState<{ kind: 'mic' | 'network' | 'server'; message?: string } | null>(null)

  const pcRef = useRef<RTCPeerConnection | null>(null)
  const dcRef = useRef<RTCDataChannel | null>(null)
  const micRef = useRef<MediaStream | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const localAnalyserRef = useRef<AnalyserNode | null>(null)
  const remoteAnalyserRef = useRef<AnalyserNode | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  // Only the candidate's speech is kept, so the acoustic grade isn't padded with
  // silence from the examiner's turns.
  const recStartRef = useRef(0)
  const segmentsRef = useRef<SpeechSegment[]>([])
  const claimedRef = useRef(0)

  const callbacks = useRef({ onEvent, onOpen })
  useEffect(() => { callbacks.current = { onEvent, onOpen } })

  const cleanup = useCallback(() => {
    try { dcRef.current?.close() } catch {}
    try { pcRef.current?.getSenders().forEach(s => s.track?.stop()) } catch {}
    try { pcRef.current?.close() } catch {}
    micRef.current?.getTracks().forEach(tr => tr.stop())
    audioCtxRef.current?.close().catch(() => {})
    if (audioRef.current) audioRef.current.srcObject = null
    pcRef.current = null; dcRef.current = null; micRef.current = null
    localAnalyserRef.current = null; remoteAnalyserRef.current = null; audioCtxRef.current = null
  }, [])

  const now = () => (recStartRef.current ? performance.now() - recStartRef.current : 0)
  const closeSegment = useCallback(() => {
    const open = segmentsRef.current[segmentsRef.current.length - 1]
    if (open && open.end === -1) open.end = now()
  }, [])

  const receive = useCallback((raw: string) => {
    let event: ExaminerEvent
    try { event = JSON.parse(raw) } catch { return }
    if (event.type === 'input_audio_buffer.speech_started') { closeSegment(); segmentsRef.current.push({ start: now(), end: -1 }) }
    if (event.type === 'input_audio_buffer.speech_stopped') closeSegment()
    callbacks.current.onEvent(event)
  }, [closeSegment])

  const send = useCallback((event: object) => {
    try { dcRef.current?.send(JSON.stringify(event)) } catch { /* closed */ }
  }, [])

  // Connect once on mount.
  useEffect(() => {
    let cancelled = false
    const analyse = (stream: MediaStream) => {
      if (!audioCtxRef.current) {
        const C = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (C) audioCtxRef.current = new C()
      }
      const ctx = audioCtxRef.current
      if (!ctx) return null
      if (ctx.state === 'suspended') ctx.resume().catch(() => {})
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      analyser.smoothingTimeConstant = 0.6
      ctx.createMediaStreamSource(stream).connect(analyser)
      return analyser
    }

    ;(async () => {
      try {
        const mic = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null)
        if (!mic) { if (!cancelled) setFailure({ kind: 'mic' }); return }
        if (cancelled) { mic.getTracks().forEach(tr => tr.stop()); return }
        micRef.current = mic

        // Record the candidate's mic for the final acoustic grade.
        try {
          const rec = new MediaRecorder(mic)
          rec.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data) }
          recStartRef.current = performance.now()
          rec.start()
          recorderRef.current = rec
        } catch { /* grade falls back to transcript-only */ }
        localAnalyserRef.current = analyse(mic)

        const pc = new RTCPeerConnection()
        pcRef.current = pc
        pc.ontrack = e => {
          if (audioRef.current) audioRef.current.srcObject = e.streams[0]
          try { remoteAnalyserRef.current = analyse(e.streams[0]) } catch { /* analyser optional */ }
        }
        pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && !cancelled) setFailure({ kind: 'network' }) }
        pc.addTrack(mic.getTracks()[0], mic)

        const dc = pc.createDataChannel('oai-events')
        dcRef.current = dc
        dc.onmessage = ev => receive(ev.data)
        dc.onopen = () => callbacks.current.onOpen(send)

        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)

        // Our server completes the SDP handshake with OpenAI (keeps the key off
        // the client and avoids any browser cross-origin call to OpenAI).
        const resp = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/sdp' }, body: offer.sdp ?? '' })
        if (redirectToPaywallOn403(resp)) { cleanup(); return }
        if (!resp.ok) {
          const message = await resp.json().then(j => j?.error as string | undefined).catch(() => undefined)
          if (!cancelled) setFailure({ kind: 'server', message })
          cleanup(); return
        }
        await pc.setRemoteDescription({ type: 'answer', sdp: await resp.text() })
        if (!cancelled) setConnected(true)
      } catch { if (!cancelled) setFailure({ kind: 'network' }) }
    })()

    return () => { cancelled = true; cleanup() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setMic = useCallback((on: boolean) => {
    micRef.current?.getAudioTracks().forEach(tr => { tr.enabled = on })
    if (!on) closeSegment()
  }, [closeSegment])

  /** The speech captured since the last call: it belongs to the answer that just ended. */
  const claimSegments = useCallback(() => {
    const own = segmentsRef.current.slice(claimedRef.current).filter(s => s.end > s.start)
    claimedRef.current = segmentsRef.current.length
    return own
  }, [])

  /** Ends the call, stores the recording and measures the pauses in it. */
  const finish = useCallback(async (sessionId: string): Promise<CallRecording> => {
    closeSegment()
    const rec = recorderRef.current
    const blob: Blob | null = await new Promise(resolve => {
      if (!rec || rec.state === 'inactive') return resolve(null)
      rec.onstop = () => resolve(new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' }))
      try { rec.stop() } catch { resolve(null) }
    })
    const segments = segmentsRef.current.filter(s => s.end > s.start)
    cleanup()
    if (!blob?.size) return { fluencyMetrics: null }

    // Two derivations from the same recording, in parallel — both use only the
    // candidate's speech segments (16 kHz, last ~3 min), not the silence while
    // the examiner talks:
    //  • a padded clip uploaded for the audio model's pronunciation grade.
    //  • a tightly-trimmed clip sent to Whisper for word-level fluency metrics.
    //    The small padding keeps segment joins under the pause threshold so
    //    they aren't miscounted as hesitations.
    const [stored, metrics] = await Promise.allSettled([
      (async () => {
        const supabase = createClient()
        const { data } = await supabase.auth.getUser()
        if (!data.user) return undefined
        const wav = await blobToWavSegments(blob, segments, { targetSampleRate: 16000, padMs: 350, maxSeconds: 180 })
        const path = `${data.user.id}/${sessionId}/full.wav`
        const { error } = await supabase.storage.from('speaking-audio').upload(path, wav, { contentType: 'audio/wav', upsert: true })
        if (error) throw error
        return path
      })(),
      (async () => {
        const wav = await blobToWavSegments(blob, segments, { targetSampleRate: 16000, padMs: 150, maxSeconds: 180 })
        const fd = new FormData()
        fd.append('audio', new File([wav], 'speech.wav', { type: 'audio/wav' }))
        const res = await fetch('/api/ai/transcribe', { method: 'POST', body: fd })
        if (!res.ok) throw new Error('transcribe failed')
        const d = await res.json()
        return {
          duration_ms: d.duration_ms ?? 0,
          words: d.words ?? 0,
          pause_count: d.pause_count ?? 0,
          pause_total_ms: d.pause_total_ms ?? 0,
          speech_rate_wpm: d.speech_rate_wpm ?? null,
        } as FluencyMetrics
      })(),
    ])
    return {
      audioPath: stored.status === 'fulfilled' ? stored.value : undefined,
      fluencyMetrics: metrics.status === 'fulfilled' ? metrics.value : null,
    }
  }, [cleanup, closeSegment])

  return { connected, failure, audioRef, localAnalyserRef, remoteAnalyserRef, send, setMic, claimSegments, finish }
}
