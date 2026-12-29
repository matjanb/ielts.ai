'use client'

// The home page, in one style with sathustle.com: cream paper, navy, book
// headings and highlighter strokes. Colours come from globals.css, layout from
// home.css. Everything the visitor can press here works without an account.

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { PlanCards } from '@/components/pricing/Plans'
import { Recording } from './Recording'
import { SCHOOLS_MAIL, SiteFooter, SiteHeader, useSignedIn } from './SiteChrome'

const WORDS = [['peoples', 'people'], ['am agree', 'agree'], ['give', 'gives'], ['depends of', 'depends on']] as const
const ESSAY: (string | number)[] = ['Nowadays many ', 0, ' think that university should be free. I ', 1, ', because education ', 2, ' young adults a chance. However, it ', 3, ' the budget.']
const CRITERIA = [['Task Response', '6.0'], ['Coherence', '5.5'], ['Vocabulary', '5.5'], ['Grammar', '5.0']] as const
const BANDS = [['Expert', '9.0', '#a3202a'], ['Very good', '8.0–8.5', '#94480f'], ['Good', '7.0–7.5', '#7a5a00'], ['Competent', '6.0–6.5', '#6b3fa0'], ['Modest', '5.0–5.5', '#1d5fa8'], ['Limited', '4.0–4.5', '#1f6b3a']] as const
const PLAN = [['p1', 40], ['p2', 20], ['p3', 10]] as const

type Part = 'listening' | 'reading' | 'writing' | 'speaking'
type Task = { part: Part; src?: string; key?: string; q: string; qEn?: boolean; o: string[]; oEn?: boolean; right: number }
const name = (p: Part) => p[0].toUpperCase() + p.slice(1)

/** The review of a short essay: press a coloured word, or go one by one. */
function EssayWindow() {
  const { t } = useLanguage()
  const [cur, setCur] = useState(0)
  const n = String(cur + 1)
  return (
    <div>
      <div className="hm-win">
        <div className="t"><span><b lang="en">Writing</b><small>{t('home.wTask')}</small></span><span className="hm-mono">40:00</span><span>{t('home.wBy')}</span></div>
        <div className="bar"><span>{t('home.wBar')}</span><span className="hm-mono">{t('home.of', { n })}</span><span>{t('land.rev.band')} <b className="hm-mono">5.5</b></span></div>
        <div className="in">
          <p className="essay" lang="en">{ESSAY.map((part, k) => typeof part === 'string' ? part
            : <button key={k} type="button" className={`c${part + 1}`} aria-pressed={part === cur} onClick={() => setCur(part)}>{WORDS[part][0]}</button>)}</p>
          <div className="fix" aria-live="polite">
            <span className="hm-mono" lang="en"><s>{WORDS[cur][0]}</s> → {WORDS[cur][1]}</span>
            <b>{t(`land.essay.e${n}t`)}</b><p>{t(`land.essay.e${n}`)}</p>
          </div>
          <ul className="crit" lang="en">{CRITERIA.map(([c, v], i) => <li key={c} className={i === 3 ? 'on' : undefined}>{c} <span className="hm-mono">{v}</span></li>)}</ul>
        </div>
        <div className="f"><span className="hm-mono">{t('home.err', { n })}</span><button type="button" className="hm-btn" onClick={() => setCur((cur + 1) % 4)}>{t('home.next')}</button></div>
      </div>
      <p className="hm-cap">{t('home.hint')}</p>
    </div>
  )
}

/** A translated line with highlighter strokes: [y:word] marks, *words* are italic. */
function Statement() {
  const { t } = useLanguage()
  const ref = useRef<HTMLElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { setSeen(true); io.disconnect() } }, { threshold: 0.4 })
    if (ref.current) io.observe(ref.current)
    return () => io.disconnect()
  }, [])
  return (
    <section ref={ref} className={'hm-say hm-w' + (seen ? ' seen' : '')}>
      <p>{t('home.say').split(/(\[[ybrg]:[^\]]+\]|\*[^*]+\*)/).map((s, i) =>
        s[0] === '[' ? <mark key={i} style={{ ['--c' as string]: `var(--mark-${s[1]})` }}>{s.slice(3, -1)}</mark>
          : s[0] === '*' ? <em key={i}>{s.slice(1, -1)}</em> : s)}</p>
    </section>
  )
}

/** One question from each part of the exam, with the answer explained. */
function TryPart() {
  const { t } = useLanguage()
  const [part, setPart] = useState(1)
  const [picked, setPicked] = useState<(number | null)[]>([null, null, null, null])
  const tasks: Task[] = useMemo(() => [
    { part: 'listening', q: 'When does the library open?', qEn: true, o: ['8:45', '9:15', '9:45'], oEn: true, right: 1 },
    { part: 'reading', src: 'For decades, sleeper trains lost passengers to cheap flights. In the last few years, several countries have opened new night routes. ', key: 'Passengers praise the comfort, although fares vary widely from one operator to another.', q: 'Night trains are now cheaper than flights.', qEn: true, o: ['True', 'False', 'Not Given'], oEn: true, right: 2 },
    { part: 'writing', src: 'Some people think children should start school at four. To what extent do you agree?', q: t('land.exam.writingQ'), o: ['School is very important for everyone.', 'I disagree, because early years are better spent in play.', 'There are many opinions about schools.'], oEn: true, right: 1 },
    { part: 'speaking', src: 'Describe a book you read recently. Say what it was about and why you chose it.', q: t('land.exam.speakingQ'), o: [t('land.exam.speakingO1'), t('land.exam.speakingO2'), t('land.exam.speakingO3')], right: 1 },
  ], [t])
  const task = tasks[part], sel = picked[part]
  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? 3 : 0
    if (!step) return
    e.preventDefault()
    const next = (part + step) % 4
    setPart(next)
    document.getElementById(`hm-tab-${next}`)?.focus()
  }

  return (
    <div className="hm-card">
      <div className="hd"><h3>{t('home.tryPart')}</h3><Link className="hm-more" href="/signup">{t('home.all')} →</Link></div>
      <div className="hm-tabs" role="tablist" onKeyDown={onKey} aria-label={t('home.tryPart')}>{tasks.map((x, i) => (
        <button key={x.part} type="button" role="tab" id={`hm-tab-${i}`} aria-selected={i === part} tabIndex={i === part ? 0 : -1} aria-controls="hm-task" lang="en" onClick={() => setPart(i)}>{name(x.part)}</button>
      ))}</div>
      <div id="hm-task" role="tabpanel" aria-labelledby={`hm-tab-${part}`} key={part}>
        <p>{t(`land.exam.${task.part}Len`)} {t(`land.exam.${task.part}Desc`)}</p>
        {task.src
          ? <div className={'pass' + (sel !== null ? ' on' : '')} lang="en">{task.src}{task.key && <mark>{task.key}</mark>}</div>
          : <div className="rec"><Recording /></div>}
        <p className="q" lang={task.qEn ? 'en' : undefined}>{task.q}</p>
        <div className={'opts' + (task.o.some(o => o.length > 14) ? ' long' : '')}>{task.o.map((o, i) => (
          <button key={i} type="button" lang={task.oEn ? 'en' : undefined} aria-pressed={sel === i} className={sel === null ? undefined : i === task.right ? 'ok' : i === sel ? 'no' : undefined}
            onClick={() => setPicked(p => p.map((v, k) => k === part ? i : v))}>{o}</button>
        ))}</div>
        <p className="ans" aria-live="polite">{sel === null ? '' : t(`land.exam.${task.part}${sel === task.right ? 'Yes' : 'No'}`)}</p>
      </div>
    </div>
  )
}

function TodayPlan() {
  const { t } = useLanguage()
  const [done, setDone] = useState([true, false, false])
  const left = PLAN.reduce((s, [, m], i) => s + (done[i] ? 0 : m), 0)
  return (
    <div className="hm-card plan">
      <div className="hd"><h3>{t('home.today')}</h3><span>{t('home.days')}</span></div>
      {PLAN.map(([k], i) => (
        <button key={k} type="button" aria-pressed={done[i]} onClick={() => setDone(d => d.map((v, j) => j === i ? !v : v))}>
          <i /><span>{t(`land.plan.${k}`)}</span><span className="hm-mono">{t(`land.plan.${k}m`)}</span>
        </button>
      ))}
      <p aria-live="polite">{left ? t('home.left', { n: String(left) }) : t('home.done')}</p>
    </div>
  )
}

export function Home() {
  const { t } = useLanguage()
  const signedIn = useSignedIn()
  const start = signedIn ? '/dashboard' : '/signup'
  const numbers = [['92', 'n1'], ['11 000+', 'n2'], ['2:45', 'n3'], ['4', 'n4']] as const
  const reviews = [['8.5', 'r1'], ['7.5', 'r2'], ['7.0', 'r3']] as const

  return (
    <div className="hm">
      <SiteHeader signedIn={signedIn} />
      <main>

      <section className="hm-hero">
        <i className="blob b1" /><i className="blob b2" /><i className="blob b3" /><i className="blob b4" />
        <div className="hm-w">
          <div>
            <h1>{t('home.h1')} <em>{t('home.h2')}</em></h1>
            <p className="sub">{t('home.sub')}</p>
            <div className="act"><Link className="hm-btn" href={start}>{t('home.start')}</Link><a className="hm-btn o" href="#parts">{t('land.hero.try')}</a></div>
          </div>
          <EssayWindow />
        </div>
      </section>

      <Statement />

      <section className="top">
        <div className="hm-w pad side">
          <h2 className="l">{t('home.why')}</h2>
          <div className="rows">{['w1', 'w2', 'w3'].map(k => <div key={k}><h3>{t(`home.${k}`)}</h3><p>{t(`home.${k}p`)}</p></div>)}</div>
        </div>
        <div className="hm-w"><ul className="nums">{numbers.map(([n, k]) => <li key={k}><b>{n}</b><span>{t(`home.${k}`)}</span></li>)}</ul></div>
      </section>

      <section className="tint" id="parts">
        <div className="hm-w pad">
          <h2>{t('home.parts')}</h2>
          <div className="two">
            <TryPart />
            <div className="hm-card">
              <div className="hd"><h3>{t('home.bandT')}</h3><Link className="hm-more" href={start}>{t('home.bandGo')} →</Link></div>
              <p>{t('home.bandD')}</p>
              <ul className="bands" lang="en">{BANDS.map(([b, v, c]) => <li key={b} style={{ ['--c' as string]: c }}>{b}<span className="hm-mono">{v}</span></li>)}</ul>
            </div>
            <div className="hm-card wide">
              <div className="hd"><h3>{t('home.mockT')}</h3><Link className="hm-more" href={start}>{t('home.mockGo')} →</Link></div>
              <p>{t('home.mockD')}</p>
            </div>
          </div>
        </div>
      </section>

      <section id="how">
        <div className="hm-w pad">
          <h2>{t('home.how')}</h2>
          <div className="how">
            <ol className="steps">{['s1', 's2', 's3'].map((k, i) => <li key={k}><span className="hm-mono">0{i + 1}</span><div><h3>{t(`home.${k}`)}</h3><p>{t(`home.${k}p`)}</p></div></li>)}</ol>
            <TodayPlan />
          </div>
        </div>
      </section>

      <section className="top">
        <div className="hm-w pad">
          <h2>{t('home.more')}</h2>
          <div className="tiles">
            <div className="tile bro" id="bro">
              <h3>{t('home.bro')}</h3><p>{t('home.broP')}</p>
              <ul className="chat"><li lang="en">I am agree with this opinion.</li><li>{t('home.broSay')}</li><li lang="en">I agree with this opinion.</li></ul>
            </div>
            <Link className="tile g" href="/essay-checker"><h3>{t('home.t1')}</h3><p>{t('home.t1p')}</p></Link>
            <Link className="tile r" href={start}><h3>{t('home.t2')}</h3><p>{t('home.t2p')}</p></Link>
            <Link className="tile y" href={start}><h3>{t('home.t3')}</h3><p>{t('home.t3p')}</p></Link>
            <a className="tile" href={SCHOOLS_MAIL}><h3>{t('home.t4')}</h3><p>{t('home.t4p')}</p></a>
          </div>
        </div>
      </section>

      <section className="top">
        <div className="hm-w pad">
          <h2>{t('land.rev.title')}</h2>
          <div className="three">{reviews.map(([s, k]) => <figure key={k}><span className="hm-mono">{t('land.rev.band')} {s}</span><blockquote>{t(`land.rev.${k}`)}</blockquote><figcaption>{t(`land.rev.${k}n`)}</figcaption></figure>)}</div>
        </div>
      </section>

      <section className="tint" id="prices">
        <div className="hm-w pad mid">
          <h2>{t('land.price.title')}</h2>
          <PlanCards freeHref={start} proHref={signedIn ? '/subscription' : '/signup'} />
          <Link className="hm-more" href="/pricing">{t('plans.compare')} →</Link>
        </div>
      </section>

      <section>
        <div className="hm-w pad side">
          <h2>{t('land.faq.title')}</h2>
          <div>{[1, 2, 3, 4].map(k => <details key={k} open={k === 1}><summary>{t(`land.faq.q${k}`)}</summary><p>{t(`land.faq.a${k}`)}</p></details>)}</div>
        </div>
      </section>

      </main>

      <div className="hm-navy">
        <div className="hm-w end"><h2 className="l">{t('home.endT')}</h2><p>{t('home.endP')}</p><Link className="hm-btn" href={start}>{t('land.end.cta')}</Link></div>
        <SiteFooter />
      </div>
    </div>
  )
}
