'use client'

import './games.css'

/** The browser reads the word aloud; no file and no paid service. */
export function speak(text: string) {
  if (typeof window === 'undefined' || !window.speechSynthesis) return
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'en-GB'
  u.rate = 0.85
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(u)
}

export function Say({ text, label, big }: { text: string; label: string; big?: boolean }) {
  const size = big ? 30 : 17
  return (
    <button type="button" className={big ? 'gm-say big' : 'gm-say'} onClick={() => speak(text)} aria-label={label}>
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
      </svg>
    </button>
  )
}
