'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Play, Volume2 } from 'lucide-react'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { resumeAudio, type AudioPosition } from '@/lib/mock/timing'

type Status = 'loading' | 'playing' | 'blocked' | 'error'

/**
 * The Listening recordings the way the exam plays them: all parts in a row,
 * once, with nothing but a volume control. Which part is open on screen has no
 * effect on the sound.
 */
export function MockAudio({ urls, initial, onProgress, onEnded }: {
  urls: string[]
  initial: AudioPosition | null
  /** Called about once a second with the place and the seconds of audio left (null until the lengths are known). */
  onProgress: (position: AudioPosition, left: number | null) => void
  onEnded: (endedAt: number) => void
}) {
  const { t } = useLanguage()
  const audioRef = useRef<HTMLAudioElement>(null)
  const place = useRef<AudioPosition | null>(initial)
  const lengths = useRef<(number | null)[]>(urls.map(() => null))
  const wantsToPlay = useRef(false)
  const trackRef = useRef(initial?.track ?? 0)
  const [status, setStatus] = useState<Status>('loading')
  const [track, setTrack] = useState(initial?.track ?? 0)
  const [volume, setVolume] = useState(1)
  const [volumeWorks, setVolumeWorks] = useState(true)

  const callbacks = useRef({ onProgress, onEnded })
  useEffect(() => { callbacks.current = { onProgress, onEnded } })

  const playFrom = useCallback((index: number, seconds: number) => {
    const el = audioRef.current
    if (!el) return
    if (index >= urls.length) { wantsToPlay.current = false; callbacks.current.onEnded(Date.now()); return }
    trackRef.current = index
    setTrack(index)
    setStatus('loading')
    wantsToPlay.current = true
    el.src = urls[index]
    if (seconds > 0) el.addEventListener('loadedmetadata', () => { el.currentTime = seconds }, { once: true })
    el.play().then(() => setStatus('playing')).catch((e: DOMException) => {
      if (e.name === 'AbortError') return // replaced by the next play()
      setStatus(e.name === 'NotAllowedError' ? 'blocked' : 'error')
    })
  }, [urls])

  const start = useCallback(() => {
    if (!place.current) { playFrom(0, 0); return }
    const next = resumeAudio(place.current, lengths.current, Date.now())
    if (next.ended) callbacks.current.onEnded(next.endedAt)
    else playFrom(next.track, next.seconds)
  }, [playFrom])

  // Read the length of every recording first: needed to know where the audio
  // should be after a break, and how much of it is left.
  useEffect(() => {
    let alive = true
    const probes = urls.map((url, i) => new Promise<void>(resolve => {
      const probe = new Audio()
      probe.preload = 'metadata'
      probe.onloadedmetadata = () => { lengths.current[i] = Number.isFinite(probe.duration) ? probe.duration : null; resolve() }
      probe.onerror = () => resolve()
      probe.src = url
    }))
    if (initial) {
      Promise.race([Promise.all(probes), new Promise(r => setTimeout(r, 6000))]).then(() => { if (alive) start() })
    } else {
      queueMicrotask(() => { if (alive) start() }) // right after the click on "Start": the browser allows sound
    }
    const el = audioRef.current
    return () => { alive = false; wantsToPlay.current = false; el?.pause() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    let last = 0
    const report = () => {
      const now = Date.now()
      if (now - last < 900) return
      last = now
      const index = trackRef.current
      place.current = { track: index, seconds: el.currentTime, at: now }
      const rest = lengths.current.slice(index)
      callbacks.current.onProgress(place.current, rest.every(l => l != null) ? rest.reduce<number>((a, l) => a + l!, 0) - el.currentTime : null)
    }
    // Headphone buttons and the system player can pause a page: carry on.
    const onPause = () => {
      if (!el.ended && wantsToPlay.current) el.play().catch(() => setStatus(s => s === 'error' ? s : 'blocked'))
    }
    el.addEventListener('timeupdate', report)
    el.addEventListener('pause', onPause)
    const media = navigator.mediaSession
    const actions: MediaSessionAction[] = ['pause', 'stop', 'seekbackward', 'seekforward', 'seekto', 'previoustrack', 'nexttrack']
    for (const a of actions) { try { media?.setActionHandler(a, () => {}) } catch { /* not supported */ } }
    return () => {
      el.removeEventListener('timeupdate', report)
      el.removeEventListener('pause', onPause)
      for (const a of actions) { try { media?.setActionHandler(a, null) } catch { /* not supported */ } }
    }
  }, [])

  function changeVolume(value: number) {
    setVolume(value)
    const el = audioRef.current
    if (!el) return
    el.volume = value
    if (Math.abs(el.volume - value) > 0.01) setVolumeWorks(false) // iPhone: only the side buttons work
  }

  return (
    <>
      <audio ref={audioRef} preload="auto"
        onEnded={() => playFrom(track + 1, 0)}
        onError={() => { if (wantsToPlay.current) setStatus('error') }} />
      <div style={{ background: 'var(--bg-soft)', color: 'var(--text)', borderBottom: '1px solid var(--border-strong)', padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 14, flexShrink: 0, fontSize: 13 }}>
        <span style={{ fontWeight: 600 }}>{t('mockExam.recording', { n: String(track + 1), m: String(urls.length) })}</span>
        {volumeWorks && (
          <label style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Volume2 size={16} aria-hidden />
            <span className="sr-only">{t('mockExam.volume')}</span>
            <input type="range" min={0} max={1} step={0.05} value={volume} onChange={e => changeVolume(Number(e.target.value))}
              style={{ width: 'min(160px, 32vw)', accentColor: 'var(--exam-btn)', cursor: 'pointer' }} />
          </label>
        )}
      </div>
      {(status === 'blocked' || status === 'error') && (
        <div role="dialog" aria-modal="true" aria-label={t('mockExam.startAudio')} style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(0,0,0,0.78)', color: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20, padding: 24, textAlign: 'center' }}>
          <p style={{ margin: 0, maxWidth: 460, fontSize: 16, lineHeight: 1.55 }}>
            {t(status === 'error' ? 'mockExam.audioError' : 'mockExam.audioRule')}
          </p>
          <button type="button" autoFocus onClick={start} style={{ display: 'inline-flex', alignItems: 'center', gap: 10, minHeight: 48, padding: '0 26px', borderRadius: 10, border: 'none', background: 'var(--exam-key)', color: '#001a55', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>
            <Play size={16} fill="currentColor" /> {t(status === 'error' ? 'common.retry' : 'mockExam.startAudio')}
          </button>
        </div>
      )}
    </>
  )
}
