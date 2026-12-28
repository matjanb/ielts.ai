'use client'

// The listening sample on the home page: a button that turns into a small
// player (play/pause, a slider, the time). The file is only loaded on press.

import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '@/lib/i18n/LanguageContext'

const SRC = '/listening/home-sample.mp3'
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export function Recording() {
  const { t } = useLanguage()
  const audio = useRef<HTMLAudioElement>(null)
  const [open, setOpen] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [length, setLength] = useState(0)

  // Another tab of the block or another page: the recording must not go on.
  useEffect(() => {
    const a = audio.current
    return () => a?.pause()
  }, [])

  // The browser reports the time only ~4 times a second; read it every frame
  // so the slider moves evenly.
  useEffect(() => {
    if (!playing) return
    let id = requestAnimationFrame(function tick() {
      if (audio.current) setTime(audio.current.currentTime)
      id = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(id)
  }, [playing])

  const toggle = () => {
    const a = audio.current
    if (!a) return
    setOpen(true)
    if (a.paused) a.play().catch(() => setPlaying(false))
    else a.pause()
  }
  const seek = (s: number) => {
    if (audio.current) audio.current.currentTime = s
    setTime(s)
  }

  return (
    <>
      <audio
        ref={audio} src={SRC} preload="none"
        onLoadedMetadata={e => setLength(e.currentTarget.duration)}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); seek(0) }}
      />
      {!open ? (
        <button type="button" className="hm-btn" onClick={toggle}>{t('land.exam.play')}</button>
      ) : (
        <div className="hm-rec">
          <button type="button" autoFocus className="hm-rec-b" onClick={toggle} aria-label={t(playing ? 'land.exam.pause' : 'land.exam.play')}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{playing ? <path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" /> : <path d="M8 4.8v14.4L19.5 12z" />}</svg>
          </button>
          <input
            type="range" min={0} max={length || 1} step={0.1} value={Math.min(time, length || 1)}
            aria-label={t('land.exam.seek')} aria-valuetext={`${clock(time)} / ${clock(length)}`}
            style={{ '--p': `${length ? (time / length) * 100 : 0}%` } as React.CSSProperties}
            onChange={e => seek(Number(e.target.value))}
          />
          <span className="hm-rec-t">{clock(time)} / {clock(length)}</span>
        </div>
      )}
    </>
  )
}
