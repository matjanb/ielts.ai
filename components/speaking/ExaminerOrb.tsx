'use client'

import { useEffect, useRef, type RefObject } from 'react'
import { Mic } from 'lucide-react'

export type OrbMode = 'think' | 'speak' | 'rec' | 'idle'

/** The examiner's "face": breathes when idle, moves with whoever is talking. */
export function ExaminerOrb({ mode, size, live, local, remote }: {
  mode: OrbMode
  size: number
  live: boolean
  local: RefObject<AnalyserNode | null>
  remote: RefObject<AnalyserNode | null>
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const orb = ref.current
    if (!live || !orb) return
    // The CSS rule for less motion cannot stop a movement driven from here.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let smooth = 0
    let frame = 0
    const lbuf = new Uint8Array(256)
    const rbuf = new Uint8Array(256)
    const rms = (an: AnalyserNode | null, buf: Uint8Array<ArrayBuffer>) => {
      if (!an) return 0
      an.getByteTimeDomainData(buf)
      let sum = 0
      for (let i = 0; i < buf.length; i++) { const x = (buf[i] - 128) / 128; sum += x * x }
      return Math.sqrt(sum / buf.length) * 3.4
    }
    const draw = () => {
      const level = Math.min(1, Math.max(rms(local.current, lbuf), rms(remote.current, rbuf)))
      smooth += (level - smooth) * 0.25
      orb.style.transform = `scale(${(1 + smooth * 0.4).toFixed(3)})`
      orb.style.filter = `brightness(${(1 + smooth * 0.5).toFixed(2)})`
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(frame); orb.style.transform = ''; orb.style.filter = '' }
  }, [live, local, remote])

  const ring = (delay: string) => (
    <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'color-mix(in srgb, var(--accent) 30%, transparent)', animation: 'pulse-ring 2.2s ease-out infinite', animationDelay: delay, pointerEvents: 'none' }}/>
  )

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      {(mode === 'speak' || mode === 'rec') && <>{ring('0s')}{ring('1.1s')}</>}
      <div
        ref={ref}
        className={mode === 'idle' ? 'orb-breathe' : ''}
        style={{
          position: 'absolute', inset: 0, borderRadius: '50%', overflow: 'hidden',
          background: 'radial-gradient(circle at 32% 26%, color-mix(in srgb, var(--accent) 80%, white) 0%, var(--accent) 46%, color-mix(in srgb, var(--accent) 55%, black) 100%)',
          boxShadow: '0 24px 70px -14px color-mix(in srgb, var(--accent) 60%, transparent), inset 0 0 50px -10px color-mix(in srgb, white 45%, transparent)',
          transition: 'filter .18s ease',
        }}
      >
        <div className="orb-blob" style={{ position: 'absolute', width: '72%', height: '72%', top: '6%', left: '10%', borderRadius: '50%', background: 'radial-gradient(circle, color-mix(in srgb, white 55%, transparent), transparent 70%)', filter: 'blur(7px)' }}/>
        <div className="orb-blob" style={{ position: 'absolute', width: '56%', height: '56%', bottom: '5%', right: '7%', borderRadius: '50%', background: 'radial-gradient(circle, color-mix(in srgb, var(--accent) 70%, black), transparent 70%)', filter: 'blur(9px)', animationDelay: '2.3s' }}/>
        {mode === 'think' && (
          <div className="orb-spin" style={{ position: 'absolute', inset: -1, borderRadius: '50%', background: 'conic-gradient(from 0deg, transparent 0deg, color-mix(in srgb, white 75%, transparent) 55deg, transparent 120deg)', WebkitMaskImage: 'radial-gradient(transparent 63%, black 65%)', maskImage: 'radial-gradient(transparent 63%, black 65%)' }}/>
        )}
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Mic size={Math.round(size * 0.19)} strokeWidth={1.8} color="color-mix(in srgb, white 92%, transparent)" />
        </div>
      </div>
    </div>
  )
}
