'use client'

import { useState, type CSSProperties } from 'react'
import META from '@/lib/imageMeta.json'

// A picture in a test. Its space is held from the first moment, a tiny blurred
// copy fills it, and the picture fades in on top when it has loaded.
// Sizes and copies are in lib/imageMeta.json (made by scripts/image-meta.mjs);
// a picture that is not there yet still works, only without the preview.
const nameOf = (src: string) => {
  const last = src.split(/[?#]/)[0].split('/').pop() ?? ''
  try { return decodeURIComponent(last) } catch { return last }
}

export function TestImage({ src, alt, cover, maxHeight, style }: {
  src: string; alt: string
  /** Fill a 4:3 tile and crop the edges. */
  cover?: boolean
  /** Shrink a tall picture so that it is no higher than this. */
  maxHeight?: string
  style?: CSSProperties
}) {
  const [state, setState] = useState<{ src: string; ok: boolean }>({ src: '', ok: false })
  const done = state.src === src, failed = done && !state.ok
  const meta = (META as unknown as Record<string, [number, number, string] | undefined>)[nameOf(src)]
  const ratio = cover ? 4 / 3 : meta && meta[0] / meta[1]
  const held = ratio !== undefined && !failed
  return (
    <span className={`ti${done ? '' : ' wait'}`} style={{
      aspectRatio: held ? String(ratio) : undefined, minHeight: held || done ? undefined : 160,
      width: maxHeight && ratio ? `min(100%, calc(${maxHeight} * ${ratio.toFixed(3)}))` : '100%', ...style,
    }}>
      {meta && <span aria-hidden="true" className="ti-blur" style={{ backgroundImage: `url(${meta[2]})` }} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- pictures of any size from storage */}
      <img key={src} src={src} alt={alt}
        // A picture from the browser's memory may be ready before React listens for it.
        ref={el => { if (el?.complete && el.naturalWidth && state.src !== src) setState({ src, ok: true }) }}
        onLoad={() => setState({ src, ok: true })} onError={() => setState({ src, ok: false })}
        style={{ position: held ? 'absolute' : 'static', inset: 0, width: '100%', height: held ? '100%' : 'auto', maxHeight: held ? undefined : maxHeight, objectFit: cover ? 'cover' : 'contain', opacity: done ? 1 : 0 }} />
    </span>
  )
}
