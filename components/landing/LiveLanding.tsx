'use client'

// The home page: a dot-matrix score board in 3D (Three.js), scroll scenes
// (GSAP + ScrollTrigger) and smooth scrolling (Lenis). Everything heavy loads
// after the first paint; without WebGL the board falls back to SVG, and with
// reduced motion the page stays still and fully readable.

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher'
import { PLANS } from '@/lib/pricing'
import { createClient } from '@/lib/supabase/client'
import { DotMark, Wordmark } from '@/components/brand/DotMark'
import './live-landing.css'

const M9 = ['111', '101', '111', '001', '111']
const SCHOOLS_MAIL = 'mailto:schools@ielts.camp?subject=ielts.camp%20for%20schools'

function Logo({ h = 34 }: { h?: number }) {
  return (
    <span className="ll-logo" style={{ display: 'inline-flex', alignItems: 'center', gap: h * 0.18, height: h }}>
      <DotMark size={h} />
      <span style={{ fontSize: h * 0.68, fontWeight: 800, letterSpacing: '-0.04em', color: '#fff', lineHeight: 1 }}><Wordmark /></span>
    </span>
  )
}

// 5x7 digits for the review scores
const DG: Record<string, string> = {
  0: '01110 10001 10011 10101 11001 10001 01110', 5: '11111 10000 11110 00001 00001 10001 01110',
  7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110', '.': '0 0 0 0 0 0 1',
}
function MiniScore({ s }: { s: string }) {
  const on = new Set<string>()
  let x = 0
  for (const ch of s) {
    const g = DG[ch].split(' ')
    g.forEach((l, j) => [...l].forEach((b, i) => { if (b === '1') on.add(`${x + i},${j}`) }))
    x += g[0].length + 1
  }
  const dots = []
  for (let y = 0; y < 7; y++) for (let i = 0; i < 13; i++) {
    const f = on.has(`${i},${y}`)
    dots.push(<circle key={`${i}-${y}`} cx={i * 10 + 5} cy={y * 10 + 5} r={4.3} fill={f ? '#111' : '#ececec'} className={f ? 'f' : undefined} />)
  }
  return <svg viewBox="0 0 130 70" aria-hidden="true">{dots}</svg>
}

const UNIS = ['Oxford', 'MIT', 'Stanford', 'ETH Zürich', 'Toronto', 'TUM', 'Edinburgh', 'UCL', 'Imperial College', 'NYU']
const PLAN_FILLED = (d: number, k: number) => (d < 17 && !(d === 6 || d === 13 || ((d === 3 || d === 11) && k === 2))) || (d === 17 && k === 0)
const CLASS = [['Aidana K.', 7, 7, 5.5, 6, 2], ['Daniyar A.', 6.5, 5, 6, 6, 1], ['Kamila T.', 7.5, 8, 7, 6.5, 3], ['Timur S.', 5.5, 6, 6, 6.5, 0]] as const
const ERRORS = ['peoples', 'am agree', 'give', 'depends of']
const FIXES = ['people', 'agree', 'gives', 'depends on']
const ESSAY: (string | number)[] = ['Nowadays many ', 0, ' think that university should be free. I ', 1, ' with this idea, because education ', 2, ' young adults a chance to find a better job. However, it ', 3, ' the budget of the country.']

type Task = { part: 'listening' | 'reading' | 'writing' | 'speaking'; src?: string; q: string; qEn: boolean; o: string[]; oEn: boolean; r: number }

const SECTIONS = [['ll-hz', 'land.nav.tasks'], ['ll-prices', 'nav.pricing'], ['ll-schools', 'footer.navSchools']] as const

// Text split into animated lines (SplitText) belongs to the language it was
// split in, so a language switch remounts the page and rebuilds the scenes.
// The band on the hero board, drawn bubble by bubble: a real font sampled at this size comes out ragged.
const DIGITS: Record<string, string[]> = {
  '5': ['1111111111', '1111111111', '1111111111', '1110000000', '1110000000', '1111111100', '1111111110', '1111111111', '0000000111', '0000000111', '1110000111', '1111111111', '0111111110', '0011111100'],
  '6': ['0011111100', '0111111110', '1111111111', '1110000111', '1110000000', '1111111100', '1111111110', '1111111111', '1110000111', '1110000111', '1110000111', '1111111111', '0111111110', '0011111100'],
  '7': ['1111111111', '1111111111', '1111111111', '0000000111', '0000001110', '0000001110', '0000011100', '0000011100', '0000111000', '0000111000', '0001110000', '0001110000', '0001110000', '0001110000'],
  '.': [...Array<string>(11).fill('000'), '111', '111', '111'],
}
function bandMask(text: string, cols: number, rows: number) {
  const GAP = 2, H = 14, out = new Float32Array(cols * rows), glyphs = [...text].map(ch => DIGITS[ch])
  const width = glyphs.reduce((w, g) => w + g[0].length, GAP * (glyphs.length - 1)), top = (rows - H) >> 1
  let left = (cols - width) >> 1
  for (const g of glyphs) {
    g.forEach((row, y) => [...row].forEach((v, x) => { if (v === '1') out[(top + y) * cols + left + x] = 1 }))
    left += g[0].length + GAP
  }
  return out
}

export function LiveLanding({ fontFamily }: { fontFamily: string }) {
  const { language } = useLanguage()
  // Signed-in visitors (e.g. after clicking the logo in their dashboard) stay
  // signed in here; their menu shows a way back to the dashboard instead of "Sign in".
  const [signedIn, setSignedIn] = useState(false)
  useEffect(() => {
    createClient().auth.getSession().then(({ data }) => setSignedIn(!!data.session)).catch(() => {})
  }, [])
  return <Landing key={language} fontFamily={fontFamily} signedIn={signedIn} />
}

function Landing({ fontFamily, signedIn }: { fontFamily: string; signedIn: boolean }) {
  const { t } = useLanguage()
  const [part, setPart] = useState(0)
  const [active, setActive] = useState('')
  const [floatNav, setFloatNav] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const [fixed, setFixed] = useState([false, false, false, false])
  const [lastFix, setLastFix] = useState(-1)
  const [picked, setPicked] = useState<(number | null)[]>([null, null, null, null])
  const [step, setStep] = useState(0)
  const nFixed = fixed.filter(Boolean).length

  const tasks: Task[] = useMemo(() => [
    { part: 'listening', q: 'When does the library open?', qEn: true, o: ['8:45', '9:15', '9:45'], oEn: true, r: 1 },
    { part: 'reading', src: 'For decades, sleeper trains lost passengers to cheap flights. In the last few years, several countries have opened new night routes.', q: 'Night trains are now cheaper than flights.', qEn: true, o: ['True', 'False', 'Not Given'], oEn: true, r: 2 },
    { part: 'writing', src: 'Some people think children should start school at four. To what extent do you agree?', q: t('land.exam.writingQ'), qEn: false, o: ['School is very important for everyone.', 'I disagree, because early years are better spent in play.', 'There are many opinions about schools.'], oEn: true, r: 1 },
    { part: 'speaking', src: 'Describe a book you read recently. Say what it was about and why you chose it.', q: t('land.exam.speakingQ'), qEn: false, o: [t('land.exam.speakingO1'), t('land.exam.speakingO2'), t('land.exam.speakingO3')], oEn: false, r: 1 },
  ], [t])

  const fix = (i: number) => {
    if (fixed[i]) return
    setLastFix(i)
    setFixed(f => f.map((v, j) => v || j === i))
  }

  const play = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance('Good morning. The library opens at quarter past nine, and closes at six.')
    u.lang = 'en-GB'; u.rate = 0.9
    speechSynthesis.speak(u)
  }

  useEffect(() => {
    const el = root.current
    if (!el) return
    const RM = matchMedia('(prefers-reduced-motion: reduce)').matches
    const FINE = matchMedia('(hover:hover) and (pointer:fine)').matches
    let dead = false
    const cleanups: (() => void)[] = []
    const $ = <T extends HTMLElement = HTMLElement>(s: string) => el.querySelector<T>(s)
    const $$ = <T extends Element = HTMLElement>(s: string) => [...el.querySelectorAll<T>(s)]

    const svgBoard = (box: HTMLElement, cols: number, rows: number, mask: Float32Array, on: string, off: string) => {
      let s = ''
      for (let i = 0; i < cols * rows; i++) s += `<circle cx="${(i % cols) * 10 + 5}" cy="${((i / cols) | 0) * 10 + 5}" r="4.3" fill="${mask[i] ? on : off}"/>`
      box.innerHTML = `<svg viewBox="0 0 ${cols * 10} ${rows * 10}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${s}</svg>`
    }
    // The digits are 27×14 bubbles: an odd width and an even height keep them exactly centred.
    const heroGrid = (w: number, h: number): [number, number] => { const r = w < 700 ? 16 : 18; return [Math.max(29, Math.round((r * w) / h) | 1), r] }
    const heroMasks = (c: number, r: number) => ['5.5', '6.5', '7.5'].map(s => bandMask(s, c, r))
    const nineMask = () => [Float32Array.from(M9.join('').split('').map(Number))]

    ;(async () => {
      await Promise.race([document.fonts?.load(`800 60px ${fontFamily}`), new Promise(r => setTimeout(r, 2500))]).catch(() => {})
      const [THREE, gsapMod, stMod, splitMod, lenisMod] = await Promise.all([
        import('three'), import('gsap'), import('gsap/ScrollTrigger'), import('gsap/SplitText'), RM ? Promise.resolve(null) : import('lenis'),
      ])
      if (dead) return
      const gsap = gsapMod.gsap, ScrollTrigger = stMod.ScrollTrigger, SplitText = splitMod.SplitText
      gsap.registerPlugin(ScrollTrigger, SplitText)

      type V2 = InstanceType<typeof THREE.Vector2>
      type Grp = InstanceType<typeof THREE.Group>
      type Opts = { grid: (w: number, h: number) => [number, number]; masks: (c: number, r: number) => Float32Array[]; on: string; off: string; glow: number; amb: number; lift: number; min: number; radius: number; push: number; tint: number; pad: number; wave?: boolean; rest?: number; pointerEl?: HTMLElement; frame?: (g: Grp, t: number, nd: V2, ptr: boolean) => void }
      const Dots = (box: HTMLElement, o: Opts) => {
        let R: InstanceType<typeof THREE.WebGLRenderer>
        try { R = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }) } catch { return null }
        R.setPixelRatio(Math.min(devicePixelRatio, 2)); box.appendChild(R.domElement); R.domElement.setAttribute('aria-hidden', 'true')
        const S = new THREE.Scene(), C = new THREE.PerspectiveCamera(30, 1, 0.1, 2000), Gp = new THREE.Group(); S.add(Gp)
        S.add(new THREE.AmbientLight(0xffffff, o.amb))
        const L = new THREE.DirectionalLight(0xffffff, 1.15 * Math.PI); L.position.set(-8, 12, 16); S.add(L)
        const L2 = new THREE.PointLight(o.glow, 0.9 * Math.PI, 0, 0); L2.position.set(14, -8, 12); S.add(L2)
        const geo = new THREE.SphereGeometry(0.43, 28, 18), mat = new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.12 })
        const on = new THREE.Color(o.on), off = new THREE.Color(o.off), tc = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3()
        const rc = new THREE.Raycaster(), pl = new THREE.Plane(), nz = new THREE.Vector3(), hit = new THREE.Vector3(), nd = new THREE.Vector2()
        const st = { intro: 1, morph: 0, lift: o.rest ?? 1 }
        let mesh: InstanceType<typeof THREE.InstancedMesh> | null = null, N = 0, cols = 0, rows = 0, masks: Float32Array[] = [], sc = new Float32Array(0), hov = new Float32Array(0), ptr = false, vis = true, raf = 0
        const t0 = performance.now()
        const draw = () => {
          if (!mesh) return
          const n = masks.length, mo = Math.max(0, Math.min(n - 1, st.morph)), k = Math.min(Math.floor(mo), n - 1), k2 = Math.min(k + 1, n - 1), f = mo - k, A = masks[k], B = masks[k2], e = st.intro, ie = 1 - e, tm = (performance.now() - t0) / 1000
          let lx = 1e9, ly = 1e9
          if (ptr) { rc.setFromCamera(nd, C); Gp.updateMatrixWorld(); nz.set(0, 0, 1).applyQuaternion(Gp.quaternion); pl.setFromNormalAndCoplanarPoint(nz, Gp.position); if (rc.ray.intersectPlane(pl, hit)) { Gp.worldToLocal(hit); lx = hit.x; ly = hit.y } }
          o.frame?.(Gp, tm, nd, ptr)
          for (let i = 0; i < N; i++) {
            const x = i % cols, y = (i / cols) | 0, gx = x - (cols - 1) / 2, gy = (rows - 1) / 2 - y, m = A[i] + (B[i] - A[i]) * f
            const dx = gx - lx, dy = gy - ly, d = Math.sqrt(dx * dx + dy * dy)
            let hv = Math.max(0, 1 - d / o.radius); hv *= hv; hov[i] += (hv - hov[i]) * 0.12
            const hh = hov[i], wave = o.wave && !RM ? Math.sin(tm * 1.6 + gx * 0.35 + gy * 0.25) * 0.18 * m : 0
            p.set(gx * e + sc[i * 3] * ie, gy * e + sc[i * 3 + 1] * ie, (m * o.lift * st.lift + hh * o.push + wave) * e + sc[i * 3 + 2] * ie)
            const z = o.min + (1 - o.min) * m + hh * 0.28; s.set(z, z, z); m4.compose(p, q, s); mesh.setMatrixAt(i, m4)
            tc.copy(off).lerp(on, Math.min(1, m + hh * o.tint)); mesh.setColorAt(i, tc)
          }
          mesh.instanceMatrix.needsUpdate = true
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
          R.render(S, C)
        }
        const build = () => {
          const w = box.clientWidth, h = box.clientHeight
          if (!w || !h) return
          const [c, r] = o.grid(w, h)
          if (c !== cols || r !== rows) {
            cols = c; rows = r; N = c * r; masks = o.masks(c, r)
            if (mesh) { Gp.remove(mesh); mesh.dispose() }
            mesh = new THREE.InstancedMesh(geo, mat, N); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); Gp.add(mesh)
            sc = new Float32Array(N * 3)
            for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), d = (cols + rows) * (0.8 + Math.random()); sc[i * 3] = d * Math.sin(b) * Math.cos(a); sc[i * 3 + 1] = d * Math.sin(b) * Math.sin(a); sc[i * 3 + 2] = d * Math.cos(b) * 0.6 }
            hov = new Float32Array(N)
          }
          R.setSize(w, h, false); C.aspect = w / h
          const tn = Math.tan((C.fov * Math.PI) / 360)
          C.position.set(0, 0, Math.max((rows / 2 + o.pad) / tn, (cols / 2 + o.pad) / tn / C.aspect) + 1.5); C.lookAt(0, 0, 0); C.updateProjectionMatrix()
          draw()
        }
        const tgt = o.pointerEl ?? box
        const move = (e: PointerEvent) => { const b = box.getBoundingClientRect(); nd.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ptr = e.pointerType === 'mouse' }
        const leave = () => { ptr = false }
        tgt.addEventListener('pointermove', move); tgt.addEventListener('pointerleave', leave)
        const io = new IntersectionObserver(es => { vis = es[0].isIntersecting }); io.observe(box)
        let rt: ReturnType<typeof setTimeout> | undefined
        const ro = new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(build, 120) }); ro.observe(box)
        const loop = () => { if (vis) draw(); raf = requestAnimationFrame(loop) }
        build(); if (!RM) raf = requestAnimationFrame(loop)
        cleanups.push(() => { cancelAnimationFrame(raf); clearTimeout(rt); io.disconnect(); ro.disconnect(); tgt.removeEventListener('pointermove', move); tgt.removeEventListener('pointerleave', leave); mesh?.dispose(); geo.dispose(); mat.dispose(); R.dispose(); R.domElement.remove() })
        return { st, group: Gp, draw }
      }

      // Facing the viewer, the lit bubbles stay close to the board: lifted higher, perspective shifts them off the grid.
      const REST = 0.3
      const hb = $('#ll-board')!, nineBox = $('#ll-nine')!
      const H = Dots(hb, { grid: heroGrid, masks: heroMasks, on: '#ffd400', off: '#2a2a2a', glow: 0xffd400, amb: 1.4, lift: 1.2, min: 0.62, radius: 6, push: 2.4, tint: 0.45, pad: 1, wave: true, rest: REST })
      if (!H) { const c = innerWidth < 700 ? 29 : 51, r = innerWidth < 700 ? 16 : 18; svgBoard(hb, c, r, bandMask('6.5', c, r), '#ffd400', '#262626') }
      const NI = Dots(nineBox, {
        grid: () => [3, 5], masks: nineMask, on: '#111111', off: '#e8c200', glow: 0xffffff, amb: 1.8, lift: 0.9, min: 0.72, radius: 2.2, push: 1.6, tint: 0.2, pad: 1.6, pointerEl: $('#ll-end')!,
        frame: (g, tm, nd, ptr) => { if (RM) return; const tx = ptr ? nd.x * 0.6 : 0, ty = ptr ? -nd.y * 0.4 : 0; g.rotation.y += (tx + Math.sin(tm * 0.6) * 0.25 - g.rotation.y) * 0.06; g.rotation.x += (ty + Math.cos(tm * 0.5) * 0.08 - g.rotation.x) * 0.06; g.position.y = Math.sin(tm * 1.1) * 0.15 },
      })
      if (!NI) svgBoard(nineBox, 3, 5, nineMask()[0], '#111', '#e8c200')

      if (RM) { if (H) { H.st.morph = 1; H.draw() } setStep(1); el.classList.add('ll-still'); return }
      el.classList.add('ll-anim')

      const ctx = gsap.context(() => {
        if (FINE) {
          const c = $('.ll-cur')!, r = $('.ll-ring')!
          const cx = gsap.quickTo(c, 'x', { duration: 0.08 }), cy = gsap.quickTo(c, 'y', { duration: 0.08 }), rx = gsap.quickTo(r, 'x', { duration: 0.45, ease: 'power3' }), ry = gsap.quickTo(r, 'y', { duration: 0.45, ease: 'power3' })
          const mv = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; el.classList.add('ll-has-cur'); cx(e.clientX); cy(e.clientY); rx(e.clientX); ry(e.clientY); el.classList.toggle('ll-on-light', !!(e.target as Element).closest?.('.ll-yel,.ll-wht')) }
          const hot = (e: Event) => !!(e.target as Element).closest?.('a,button,summary')
          const ov = (e: Event) => { if (hot(e)) gsap.to(r, { scale: 1.7, duration: 0.3 }) }
          const ou = (e: Event) => { if (hot(e)) gsap.to(r, { scale: 1, duration: 0.3 }) }
          addEventListener('pointermove', mv); el.addEventListener('pointerover', ov); el.addEventListener('pointerout', ou)
          cleanups.push(() => { removeEventListener('pointermove', mv); el.removeEventListener('pointerover', ov); el.removeEventListener('pointerout', ou) })
        }

        if (H) { H.st.intro = 0; gsap.to(H.st, { intro: 1, duration: 2.2, ease: 'expo.out', delay: 0.15 }) }
        gsap.from('.ll-hh p, .ll-hh .ll-btn, .ll-cap', { y: 24, opacity: 0, duration: 0.8, stagger: 0.06, ease: 'power3.out', delay: 0.1 })

        const ht = gsap.timeline({ scrollTrigger: { trigger: '#ll-hero', start: 'top top', end: '+=110%', pin: true, scrub: 0.6, onUpdate: s => setStep(s.progress < 0.3 ? 0 : s.progress < 0.72 ? 1 : 2) } })
        if (H) {
          ht.to(H.st, { morph: 1, duration: 1, ease: 'power2.inOut' }).to(H.group.rotation, { x: -0.62, y: 0.38, duration: 1, ease: 'power2.inOut' }, 0).to(H.st, { lift: 3.2, duration: 1 }, 0)
            .to(H.st, { morph: 2, duration: 1, ease: 'power2.inOut' }).to(H.group.rotation, { x: 0, y: 0, duration: 1, ease: 'power2.inOut' }, 1).to(H.st, { lift: REST, duration: 1 }, 1)
        } else ht.to({}, { duration: 2 })

        gsap.set('.ll-fab', { y: '160%' })
        ScrollTrigger.create({ trigger: '#ll-essay', start: 'top 60%', endTrigger: '#ll-end', end: 'top 80%', onToggle: s => { gsap.to('.ll-fab', { y: s.isActive ? 0 : '160%', duration: s.isActive ? 0.6 : 0.4, ease: 'expo.out' }) } })

        $$('.ll-sp').forEach(h => {
          const sp = new SplitText(h, { type: 'lines', linesClass: 'll-line', mask: 'lines' })
          gsap.from(sp.lines, { yPercent: 105, duration: 1, stagger: 0.08, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 85%' } })
        })

        gsap.fromTo('#ll-tx .w, #ll-tx button', { opacity: 0.18 }, { opacity: 1, stagger: 0.04, ease: 'none', scrollTrigger: { trigger: '#ll-tx', start: 'top 80%', end: 'bottom 60%', scrub: true } })

        gsap.from('.ll-tabs button', { y: 30, opacity: 0, stagger: 0.06, duration: 0.7, ease: 'expo.out', scrollTrigger: { trigger: '.ll-tabs', start: 'top 88%' } })

        // floating menu and the section it is on
        ScrollTrigger.create({ trigger: '#ll-hero', start: 'bottom 40%', end: 99999, onToggle: s => setFloatNav(s.isActive) })
        SECTIONS.forEach(([id]) => ScrollTrigger.create({ trigger: '#' + id, start: 'top 45%', end: 'bottom 45%', onToggle: s => { if (s.isActive) setActive(id); else setActive(a => (a === id ? '' : a)) } }))

        if (FINE) $$('.ll-pl').forEach(c => {
          const rx = gsap.quickTo(c, 'rotationX', { duration: 0.6, ease: 'power3' }), ry = gsap.quickTo(c, 'rotationY', { duration: 0.6, ease: 'power3' })
          const mv = (e: PointerEvent) => { const b = c.getBoundingClientRect(); gsap.set(c, { transformPerspective: 1100 }); ry(((e.clientX - b.left) / b.width - 0.5) * 9); rx(-((e.clientY - b.top) / b.height - 0.5) * 9) }
          const lv = () => { rx(0); ry(0) }
          c.addEventListener('pointermove', mv); c.addEventListener('pointerleave', lv)
          cleanups.push(() => { c.removeEventListener('pointermove', mv); c.removeEventListener('pointerleave', lv) })
        })

        gsap.to('#ll-mon i b', { scale: 1, ease: 'back.out(2)', stagger: 0.04, scrollTrigger: { trigger: '#ll-mon', start: 'top 80%', end: 'bottom 45%', scrub: 0.6 } })
        gsap.to('#ll-tl3 i b', { scale: 1, stagger: 0.25, duration: 0.5, ease: 'back.out(2)', scrollTrigger: { trigger: '#ll-tl3', start: 'top 78%' } })
        $$('#ll-rv svg').forEach(s => gsap.from(s.querySelectorAll('.f'), { scale: 0, transformOrigin: 'center', duration: 0.5, stagger: { each: 0.025, from: 'random' }, ease: 'back.out(3)', scrollTrigger: { trigger: s, start: 'top 88%' } }))

        gsap.from('.ll-pl', { rotationX: -40, y: 80, opacity: 0, transformPerspective: 1200, transformOrigin: '50% 100%', stagger: 0.12, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.ll-pr', start: 'top 82%' } })
        gsap.from('.ll-ts tbody tr', { x: -30, opacity: 0, stagger: 0.08, duration: 0.7, ease: 'power3.out', scrollTrigger: { trigger: '.ll-ts', start: 'top 82%' } })
        gsap.from('.ll-ts td b', { scale: 0, stagger: 0.12, duration: 0.7, ease: 'elastic.out(1,.5)', delay: 0.4, scrollTrigger: { trigger: '.ll-ts', start: 'top 82%' } })

        if (NI) { NI.st.intro = 0; ScrollTrigger.create({ trigger: '#ll-end', start: 'top 70%', once: true, onEnter: () => { gsap.to(NI.st, { intro: 1, duration: 2.2, ease: 'expo.out' }) } }) }
      }, el)
      cleanups.push(() => ctx.revert())

      let lenis: InstanceType<NonNullable<typeof lenisMod>['default']> | null = null
      if (lenisMod) {
        lenis = new lenisMod.default({ lerp: 0.1, smoothWheel: true })
        lenis.on('scroll', ScrollTrigger.update)
        const tick = (tm: number) => lenis!.raf(tm * 1000)
        gsap.ticker.add(tick); gsap.ticker.lagSmoothing(0)
        cleanups.push(() => { gsap.ticker.remove(tick); lenis!.destroy() })
      }
      const mq = $('#ll-mq')!
      let mx = 0, boost = 0
      const mqTick = () => { const w = mq.scrollWidth / 2; if (!w) return; const v = lenis ? Math.abs(lenis.velocity) : 0; boost += (Math.min(v * 0.5, 12) - boost) * 0.08; mx -= 0.7 + boost; if (-mx >= w) mx += w; mq.style.transform = `translate3d(${mx}px,0,0)` }
      gsap.ticker.add(mqTick); cleanups.push(() => gsap.ticker.remove(mqTick))

      const anchors = $$<HTMLAnchorElement>('a[href^="#"]')
      const jump = (e: MouseEvent) => { const target = el.querySelector<HTMLElement>((e.currentTarget as HTMLAnchorElement).getAttribute('href')!); if (!target) return; e.preventDefault(); if (lenis) lenis.scrollTo(target, { duration: 1.4 }); else target.scrollIntoView({ behavior: 'smooth' }) }
      anchors.forEach(a => a.addEventListener('click', jump))
      cleanups.push(() => anchors.forEach(a => a.removeEventListener('click', jump)))
      ScrollTrigger.refresh()
    })()

    return () => { dead = true; cleanups.reverse().forEach(f => { try { f() } catch { /* already gone */ } }) }
  }, [fontFamily])

  const caps = [t('land.hero.cap1'), t('land.hero.cap2'), t('land.hero.cap3')]
  const reviews = [['8.5', 'r1'], ['7.5', 'r2'], ['7.0', 'r3']] as const
  const durName = (k: string) => t(`pricing.${k}`)
  const money = (n: number) => '$' + n.toFixed(2)

  return (
    <div ref={root} className="ll" style={{ fontFamily }}>
      <div className="ll-cur" aria-hidden="true" /><div className="ll-ring" aria-hidden="true" />

      <section id="ll-hero" className="ll-blk">
        <div className="ll-in ll-top">
          <a href="#ll-hero" aria-label="ielts.camp"><Logo /></a>
          <nav className="ll-cap-nav" aria-label={t('land.nav.label')}>
            <Link href="/essay-checker">{t('nav.essayChecker')}</Link>
            {SECTIONS.map(([id, k]) => <a key={id} href={'#' + id}>{t(k)}</a>)}
          </nav>
          <div className="ll-lang"><LanguageSwitcher /></div>
          {signedIn
            ? <Link className="ll-btn ll-topbtn" href="/dashboard">{t('nav.dashboard')} →</Link>
            : <><Link className="ll-tl" href="/login">{t('nav.login')}</Link>
              <Link className="ll-btn ll-topbtn" href="/signup">{t('land.cta')}</Link></>}
        </div>
        <div className="ll-in ll-hh">
          <h1>{t('land.hero.title')}</h1>
          <div>
            <p>{t('land.hero.sub')}</p>
            <div className="ll-ac"><Link className="ll-btn" href="/signup">{t('land.cta')}</Link><a className="ll-btn ll-o" href="#ll-hz">{t('land.hero.try')}</a></div>
          </div>
        </div>
        <div className="ll-in" id="ll-board" role="img" aria-label={t('land.hero.boardLabel')} />
        <div className="ll-in ll-cap">
          <span aria-live="polite">{step === 0 ? <><span className="ll-cap-a">{t('land.hero.cap1a')}</span> <span className="ll-cap-b">{t('land.hero.cap1b')}</span></> : caps[step]}</span>
        </div>
      </section>

      <section id="ll-essay" className="ll-yel"><div className="ll-in">
        <h2 className="ll-sp">{t('land.essay.title')}</h2>
        <div className="ll-es">
          <p className="ll-txt" lang="en" id="ll-tx">{ESSAY.map((part, k) => typeof part === 'number'
            ? <button key={k} type="button" className={fixed[part] ? 'ok' : undefined} onClick={() => fix(part)} aria-label={fixed[part] ? FIXES[part] : `${ERRORS[part]}: ${t('land.essay.fixLabel')}`}><span key={fixed[part] ? 'a' : 'b'}>{fixed[part] ? FIXES[part] : ERRORS[part]}</span></button>
            : part.split(/(\s+)/).map((w, j) => /^\s*$/.test(w) ? w : <span key={`${k}-${j}`} className="w">{w}</span>))}</p>
          <div className="ll-why">
            <div className="ll-cnt" aria-hidden="true">{fixed.map((_, i) => <i key={i} className={i < nFixed ? 'f' : undefined}><b /></i>)}</div>
            <p aria-live="polite">{lastFix < 0
              ? <><b>{t('land.essay.introTitle')}</b>{t('land.essay.intro')}</>
              : <><b>{t(`land.essay.e${lastFix + 1}t`)}</b>{t(`land.essay.e${lastFix + 1}`)}{nFixed === 4 ? ' ' + t('land.essay.all') : ''}</>}</p>
            <Link className="ll-btn ll-d" href="/essay-checker">{t('land.essay.cta')}</Link>
          </div>
        </div>
      </div></section>

      <section id="ll-hz" className="ll-wht"><div className="ll-in">
        <h2 className="ll-sp">{t('land.exam.title')}</h2>
        <div className="ll-tabs" role="tablist" aria-label={t('land.exam.title')}>{tasks.map((tk, i) => (
          <button key={tk.part} type="button" role="tab" id={`ll-tab-${i}`} aria-selected={part === i} aria-controls="ll-stage" className={part === i ? 'on' : undefined} onClick={() => setPart(i)} lang="en">
            <i>{i + 1}</i>{tk.part[0].toUpperCase() + tk.part.slice(1)}
          </button>
        ))}</div>
        {(() => {
          const tk = tasks[part], sel = picked[part]
          return (
            <div className="ll-stage" id="ll-stage" role="tabpanel" aria-labelledby={`ll-tab-${part}`} key={part}>
              <div className="ll-about"><h3 lang="en">{tk.part[0].toUpperCase() + tk.part.slice(1)}</h3><p className="ll-meta"><b>{t(`land.exam.${tk.part}Len`)}</b> {t(`land.exam.${tk.part}Desc`)}</p></div>
              <div className="ll-task">
                <div className="ll-src" lang={tk.src ? 'en' : undefined}>{tk.src ?? <button type="button" className="ll-btn" onClick={play}>{t('land.exam.play')}</button>}</div>
                <p className="ll-q" lang={tk.qEn ? 'en' : undefined}>{tk.q}</p>
                <div className="ll-op">{tk.o.map((o, j) => (
                  <button type="button" key={j} lang={tk.oEn ? 'en' : undefined} aria-pressed={sel === j} className={sel === null ? undefined : j === tk.r ? 'r' : j === sel ? 'x' : undefined} onClick={() => setPicked(p => p.map((v, m) => (m === part ? j : v)))}><i />{o}</button>
                ))}</div>
                <p className="ll-res" aria-live="polite" key={sel ?? 'n'}>{sel === null ? '' : t(`land.exam.${tk.part}${sel === tk.r ? 'Yes' : 'No'}`)}</p>
                {part < 3 && <button type="button" className="ll-next" onClick={() => setPart(part + 1)}>{tasks[part + 1].part[0].toUpperCase() + tasks[part + 1].part.slice(1)} →</button>}
              </div>
            </div>
          )
        })()}
      </div></section>

      <section className="ll-blk"><div className="ll-in ll-day">
        <div>
          <h2 className="ll-sp">{t('land.plan.title')}</h2>
          <p className="ll-lead">{t('land.plan.sub')}</p>
          <ul id="ll-tl3">{(['p1', 'p2', 'p3'] as const).map(k => <li key={k}><i><b /></i>{t(`land.plan.${k}`)}<span>{t(`land.plan.${k}m`)}</span></li>)}</ul>
          <Link className="ll-btn" href="/signup">{t('land.plan.cta')}</Link>
        </div>
        <div className="ll-mon" id="ll-mon" role="img" aria-label={t('land.plan.label')}>
          {Array.from({ length: 21 }, (_, i) => i + 1).map(d => <div key={d} className={d === 17 ? 't' : undefined}>{d}{[0, 1, 2].map(k => <i key={k}>{PLAN_FILLED(d, k) && <b />}</i>)}</div>)}
        </div>
      </div></section>

      <section className="ll-wht" id="ll-rev">
        <div className="ll-in"><h2 className="ll-sp">{t('land.rev.title')}</h2>
          <div className="ll-rv" id="ll-rv">{reviews.map(([s, k]) => <figure key={k}><div role="img" aria-label={`${t('land.rev.band')} ${s}`}><MiniScore s={s} /></div><blockquote>{t(`land.rev.${k}`)}</blockquote><figcaption>{t(`land.rev.${k}n`)}</figcaption></figure>)}</div>
        </div>
        <div className="ll-mq" role="img" aria-label={`${t('land.rev.unisLabel')}: ${UNIS.join(', ')}`}><div id="ll-mq">{[0, 1].map(r => UNIS.map(u => <span key={`${r}${u}`} aria-hidden="true">{u}</span>))}</div></div>
        <div className="ll-in"><p className="ll-un">{t('land.rev.unis')}</p></div>
      </section>

      <section className="ll-yel" id="ll-prices"><div className="ll-in">
        <h2 className="ll-sp">{t('land.price.title')}</h2>
        <div className="ll-pr">{PLANS.map(p => (
          <div key={p.id} className={'ll-pl' + (p.popular ? ' m' : '')}>
            <h3>{durName(p.nameKey)}</h3>
            <div className="ll-p">{money(p.price)}</div>
            <small>{p.months === 1 ? t('land.price.monthly') : t('land.price.save', { full: money(p.fullPrice), pct: String(p.discountPct), pm: money(p.price / p.months) })}</small>
            <Link className={'ll-btn' + (p.popular ? '' : ' ll-d')} href="/signup">{t('land.price.choose', { name: durName(p.nameKey) })}</Link>
          </div>
        ))}</div>
        <div className="ll-all">
          <div><h3>{t('land.price.freeT')}</h3><ul>{(['f1', 'f2', 'f3'] as const).map(k => <li key={k}>{t(`land.price.${k}`)}</li>)}</ul></div>
          <div><h3>{t('land.price.subT')}</h3><ul>{(['s1', 's2', 's3'] as const).map(k => <li key={k}>{t(`land.price.${k}`)}</li>)}</ul></div>
        </div>
      </div></section>

      <section className="ll-blk" id="ll-schools"><div className="ll-in ll-sc">
        <div><h2 className="ll-sp">{t('land.school.title')}</h2><p className="ll-lead">{t('land.school.sub')}</p><a className="ll-btn" href={SCHOOLS_MAIL}>{t('land.school.cta')}</a></div>
        <div className="ll-ts" tabIndex={0} role="region" aria-label={t('land.school.example')}><table>
          <thead><tr><th>{t('land.school.example')}</th><th>L</th><th>R</th><th>W</th><th>S</th></tr></thead>
          <tbody>{CLASS.map(([n, ...r]) => <tr key={n}><td>{n}</td>{r.slice(0, 4).map((v, j) => <td key={j}>{j === r[4] ? <b>{Number(v).toFixed(1)}</b> : Number(v).toFixed(1)}</td>)}</tr>)}</tbody>
        </table></div>
      </div></section>

      <section className="ll-wht"><div className="ll-in ll-fq">
        <h2 className="ll-sp">{t('land.faq.title')}</h2>
        <div>{[1, 2, 3, 4].map(k => <details key={k} open={k === 1}><summary>{t(`land.faq.q${k}`)}</summary><p>{t(`land.faq.a${k}`)}</p></details>)}</div>
      </div></section>

      <section className="ll-yel ll-end" id="ll-end"><div className="ll-in">
        <div><h2 className="ll-sp">{t('land.end.title')}</h2><Link className="ll-btn ll-d" href="/signup">{t('land.end.cta')}</Link></div>
        <div id="ll-nine" role="img" aria-label={t('land.end.logo')} />
      </div></section>

      <footer className="ll-blk"><div className="ll-in ll-ft">
        <span className="ll-ftlogo"><Logo h={30} /></span>
        <Link href="/essay-checker">{t('nav.essayChecker')}</Link>
        <Link href="/privacy">{t('footer.navPrivacy')}</Link>
        <Link href="/terms">{t('footer.navTerms')}</Link>
        <Link href="/refund">{t('footer.navRefund')}</Link>
        <p>{t('land.foot')}</p>
      </div></footer>
      <nav className={'ll-cap-nav ll-fnav' + (floatNav ? ' show' : '')} aria-label={t('land.nav.label')} aria-hidden={!floatNav} inert={!floatNav}>
        <a href="#ll-hero" className="ll-fnav-logo" aria-label="ielts.camp"><Logo h={22} /></a>
        {SECTIONS.map(([id, k]) => <a key={id} href={'#' + id} className={active === id ? 'on' : undefined}>{t(k)}</a>)}
        <Link href={signedIn ? '/dashboard' : '/login'}>{t(signedIn ? 'nav.dashboard' : 'nav.login')}</Link>
      </nav>
      <Link className="ll-btn ll-fab" href={signedIn ? "/dashboard" : "/signup"}>{signedIn ? t("nav.dashboard") : t("land.cta")}</Link>
    </div>
  )
}
