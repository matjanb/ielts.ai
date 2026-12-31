'use client'

// The home page, in one style with sathustle.com: cream paper, navy, one italic
// phrase in each heading and small ink drawings. Colours come from globals.css,
// layout from home.css. Everything the visitor can press works without an account.

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useLanguage, useLocalePath } from '@/lib/i18n/LanguageContext'
import { PLANS } from '@/lib/pricing'
import { savePendingPlan } from '@/lib/pendingPlan'
import { Buddy, Camp, City, Climb, Grad, Plane, Questions, Reader, Sculpture, Silk, Spy, Train } from './Doodles'
import { Recording } from './Recording'
import { SCHOOLS_MAIL, SiteFooter, SiteHeader, useSignedIn } from './SiteChrome'

const WORDS = [['peoples', 'people'], ['am agree', 'agree'], ['give', 'gives'], ['depends of', 'depends on']] as const
const ESSAY: (string | number)[] = ['Nowadays many ', 0, ' think that university should be free. I ', 1, ', because education ', 2, ' young adults a chance. However, it ', 3, ' the budget.']
const CRITERIA = [['Task Response', '6.0'], ['Coherence', '5.5'], ['Vocabulary', '5.5'], ['Grammar', '5.0']] as const
// which criterion each of the four mistakes counts against, and its highlighter
const CRITERION = [2, 3, 3, 2], INK = ['y', 'b', 'r', 'g']
const BANDS = [['Expert', '9.0', '#a3202a'], ['Very good', '8.0–8.5', '#94480f'], ['Good', '7.0–7.5', '#7a5a00'], ['Competent', '6.0–6.5', '#6b3fa0'], ['Modest', '5.0–5.5', '#1d5fa8'], ['Limited', '4.0–4.5', '#1f6b3a']] as const
const PLAN = [['p1', 40], ['p2', 20], ['p3', 10]] as const
const money = (n: number) => '$' + n.toFixed(2)
// A free start must not carry a plan picked earlier on a price card into the checkout
const forgetPlan = () => savePendingPlan(null)

type Part = 'listening' | 'reading' | 'writing' | 'speaking'
type Task = { part: Part; src?: string; key?: string; q: string; qEn?: boolean; o: string[]; oEn?: boolean; right: number }
const name = (p: Part) => p[0].toUpperCase() + p.slice(1)

/** A translated heading: the words between *stars* are set in the italic face. */
function Em({ k }: { k: string }) {
  const { t } = useLanguage()
  return <>{t(k).split(/\*([^*]+)\*/).map((s, i) => i % 2 ? <em key={i}>{s}</em> : s)}</>
}

/** The review of a short essay: press a coloured word, or go one by one. */
function EssayWindow() {
  const { t } = useLanguage()
  const [cur, setCur] = useState(0)
  const n = String(cur + 1)
  return (
    <div className="hm-demo">
      <Spy />
      <div className="hm-win">
        <div className="t"><span><b lang="en">Writing</b><small>{t('home.wTask')}</small></span><span className="hm-mono">40:00</span><span><i />{t('home.wBy')}</span></div>
        <div className="bar"><span>{t('home.wBar')}</span><span className="hm-mono">{t('home.of', { n })}</span><span>{t('land.rev.band')} <b className="hm-mono">5.5</b></span></div>
        <div className="in">
          <p className="essay" lang="en">{ESSAY.map((part, k) => typeof part === 'string' ? part
            : <button key={k} type="button" className={`c${part + 1}`} aria-pressed={part === cur} onClick={() => setCur(part)}>{WORDS[part][0]}</button>)}</p>
          <div className="fix" aria-live="polite" style={{ ['--hl' as string]: `var(--mark-${INK[cur]})` }}>
            <span className="hm-mono" lang="en"><s>{WORDS[cur][0]}</s> → {WORDS[cur][1]}</span>
            <b>{t(`land.essay.e${n}t`)}</b><p>{t(`land.essay.e${n}`)}</p>
          </div>
          <ul className="crit" lang="en">{CRITERIA.map(([c, v], i) => <li key={c} className={i === CRITERION[cur] ? 'on' : undefined}>{c} <span className="hm-mono">{v}</span></li>)}</ul>
        </div>
        <div className="f"><span className="hm-mono">{t('home.err', { n })}</span><button type="button" className="hm-btn" onClick={() => setCur((cur + 1) % 4)}>{t('home.next')} →</button></div>
      </div>
      <p className="hm-cap">{t('home.hint')}</p>
    </div>
  )
}

/** One question from each part of the exam, with the answer explained. */
function TryPart({ href }: { href: string }) {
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
      <div className="hd"><h3>{t('home.tryPart')}</h3><Link className="hm-more" href={href} onClick={forgetPlan}>{t('home.all')} →</Link></div>
      <div className="hm-tabs" role="tablist" onKeyDown={onKey} aria-label={t('home.tryPart')}>{tasks.map((x, i) => (
        <button key={x.part} type="button" role="tab" id={`hm-tab-${i}`} aria-selected={i === part} tabIndex={i === part ? 0 : -1} aria-controls="hm-task" lang="en" onClick={() => setPart(i)}>{name(x.part)}</button>
      ))}</div>
      <div id="hm-task" role="tabpanel" aria-labelledby={`hm-tab-${part}`} key={part}>
        <p>{t(`land.exam.${task.part}Len`)} {t(`land.exam.${task.part}Desc`)}</p>
        {task.part === 'reading' && <Train />}
        {task.src
          ? <div className={'pass' + (sel !== null ? ' on' : '')} lang="en">{task.src}{task.key && <mark>{task.key}</mark>}</div>
          : <div className="rec"><Recording /></div>}
        <p className="q" lang={task.qEn ? 'en' : undefined}>{task.q}</p>
        <div className={'opts' + (task.o.some(o => o.length > 14) ? ' long' : '')}>{task.o.map((o, i) => (
          <button key={i} type="button" lang={task.oEn ? 'en' : undefined} aria-pressed={sel === i} className={sel === null ? undefined : i === task.right ? 'ok' : i === sel ? 'no' : undefined}
            onClick={() => setPicked(p => p.map((v, k) => k === part ? i : v))}>{o}</button>
        ))}</div>
        <p className="ans" aria-live="polite">{sel === null ? t('home.pick') : t(`land.exam.${task.part}${sel === task.right ? 'Yes' : 'No'}`)}</p>
      </div>
    </div>
  )
}

/** The band scale: the slider lights up the row of the chosen goal. */
function Scale({ href }: { href: string }) {
  const { t } = useLanguage()
  const [goal, setGoal] = useState(7.5)
  return (
    <div className="hm-card">
      <div className="hd"><h3>{t('home.bandT')}</h3><Link className="hm-more" href={href} onClick={forgetPlan}>{t('home.bandGo')} →</Link></div>
      <p>{t('home.bandD')}</p>
      <div className="target">
        <label htmlFor="hm-goal">{t('home.goal')}</label><output htmlFor="hm-goal">{goal.toFixed(1)}</output>
        <input id="hm-goal" type="range" min={4} max={9} step={0.5} value={goal} aria-valuetext={t('home.goalOf', { n: goal.toFixed(1) })}
          style={{ ['--p' as string]: `${(goal - 4) * 20}%` }} onChange={e => setGoal(Number(e.target.value))} />
        <div><span>4.0</span><span>9.0</span></div>
      </div>
      <ul className="bands" lang="en">{BANDS.map(([b, v, c], i) => <li key={b} className={9 - Math.floor(goal) === i ? 'chosen' : undefined} style={{ ['--c' as string]: c }}>{b}<span className="hm-mono">{v}</span></li>)}</ul>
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

/** One card for each length of access. The sums come from lib/pricing.ts. */
function Prices({ signedIn }: { signedIn: boolean }) {
  const { t } = useLanguage()
  return (
    <div className="prices">{PLANS.map(p => {
      const plan = t(`pricing.${p.nameKey}`)
      return (
        <div key={p.id} className={'hm-card' + (p.popular ? ' hot' : '')}>
          <div className="hd"><h3>{plan}</h3>{p.discountPct > 0 && <span className="tag">−{p.discountPct}%</span>}</div>
          <div className="cost">{money(p.price)}</div>
          <small>{p.months === 1 ? t('plans.bill1', { price: money(p.price) }) : t('home.pricePer', { full: money(p.fullPrice), per: money(p.price / p.months) })}</small>
          <Link className={'hm-btn' + (p.popular ? '' : ' o')} href={signedIn ? `/subscription?plan=${p.id}` : '/signup'} onClick={() => savePendingPlan(signedIn ? null : p.id)}>{t('home.choose', { plan })}</Link>
        </div>
      )
    })}</div>
  )
}

export function Home() {
  const { t } = useLanguage()
  const to = useLocalePath()
  const signedIn = useSignedIn()
  const start = signedIn ? '/dashboard' : '/signup'
  const numbers = [['92', 'n1'], ['11 000+', 'n2'], [t('home.n3v'), 'n3'], ['4', 'n4']]
  const reviews = [['8.5', 'r1'], ['7.5', 'r2'], ['7.0', 'r3']] as const

  return (
    <div className="hm">
      <SiteHeader signedIn={signedIn} />
      <main>

      <section className="hm-hero">
        <Silk />
        <div className="hm-w first">
          <div>
            <h1><span className="perch">{t('home.h1a')}<Reader /><Plane /></span><br />{t('home.h1b')}<br /><em>{t('home.h1c')}</em></h1>
            <p className="sub">{t('home.sub')}</p>
            <div className="act">
              <Link className="hm-btn" href={start} onClick={forgetPlan}>{t('home.start')}<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12l8-8M5.5 4H12v6.5" /></svg></Link>
              <a className="hm-btn o" href="#parts">{t('home.try')}</a>
            </div>
            <p className="note">{t('home.note')}</p>
          </div>
          <EssayWindow />
        </div>
      </section>

      <section>
        <div className="hm-w pad side story">
          <div><h2><Em k="home.storyT" /></h2><Camp /></div>
          <div className="rows">{['w1', 'w2', 'w3'].map(k => <div key={k}><h3>{t(`home.${k}`)}</h3><p>{t(`home.${k}p`)}</p></div>)}</div>
        </div>
        <div className="hm-w"><ul className="nums">{numbers.map(([n, k]) => <li key={k}><b>{n}</b><span>{t(`home.${k}`)}</span></li>)}</ul></div>
      </section>

      <section className="tint" id="parts">
        <div className="hm-w pad">
          <h2><Em k="home.partsT" /></h2>
          <div className="two">
            <TryPart href={start} />
            <Scale href={start} />
            <div className="hm-card wide">
              <div className="hd"><h3>{t('home.mockT')}</h3><Link className="hm-more" href={start} onClick={forgetPlan}>{t('home.mockGo')} →</Link></div>
              <p>{t('home.mockD')}</p>
            </div>
          </div>
        </div>
      </section>

      <section id="how">
        <div className="hm-w pad">
          <div className="walk"><h2><Em k="home.howT" /></h2><Climb /></div>
          <div className="how">
            <ol className="steps">{['s1', 's2', 's3'].map((k, i) => <li key={k}><span className="hm-mono">0{i + 1}</span><div><h3>{t(`home.${k}`)}</h3><p>{t(`home.${k}p`)}</p></div></li>)}</ol>
            <TodayPlan />
          </div>
        </div>
      </section>

      <section className="top">
        <div className="hm-w pad">
          <h2><Em k="home.moreT" /></h2>
          <div className="tiles">
            <div className="tile bro" id="bro">
              <Buddy />
              <h3>{t('home.bro')}</h3><p>{t('home.broP')}</p>
              {/* what a round with Bro sounds like: he asks a word, the student answers out loud */}
              <ul className="chat"><li>{t('home.broAsk')}</li><li lang="en">Teapot?</li><li>{t('home.broSay')}</li></ul>
            </div>
            <Link className="tile g" href={to('/essay-checker')}><Sculpture k={1} /><h3>{t('home.t1')}</h3><p>{t('home.t1p')}</p></Link>
            <Link className="tile r" href={signedIn ? '/dashboard/speaking' : '/signup'} onClick={forgetPlan}><Sculpture k={2} /><h3>{t('home.t2')}</h3><p>{t('home.t2p')}</p></Link>
            <Link className="tile y" href={signedIn ? '/vocabulary' : '/signup'} onClick={forgetPlan}><Sculpture k={3} /><h3>{t('home.t3')}</h3><p>{t('home.t3p')}</p></Link>
            <a className="tile" href={SCHOOLS_MAIL}><Sculpture k={4} /><h3>{t('home.t4')}</h3><p>{t('home.t4p')}</p></a>
          </div>
        </div>
      </section>

      <section className="top">
        <div className="hm-w pad">
          <h2><Em k="home.revT" /></h2>
          <div className="three">{reviews.map(([s, k], i) => (
            <figure key={k}>
              <div className="postcard"><City n={i} /><i>{t(`home.c${i + 1}`)}</i></div>
              <b>{t('land.rev.band')} {s}</b><blockquote>{t(`land.rev.${k}`)}</blockquote><figcaption>{t(`land.rev.${k}n`)}</figcaption>
            </figure>
          ))}</div>
        </div>
      </section>

      <section className="tint" id="prices">
        <div className="hm-w pad">
          <h2><Em k="home.priceT" /></h2>
          <p className="price-sub">{t('home.priceSub')}</p>
          <Prices signedIn={signedIn} />
          <p className="free">{t('home.free')} <Link className="hm-more" href={to('/pricing')}>{t('plans.compare')} →</Link></p>
        </div>
      </section>

      <section>
        <div className="hm-w pad side">
          <div><h2><Em k="home.faqT" /></h2><Questions /></div>
          <div>{[1, 2, 3, 4].map(k => <details key={k} open={k === 1}><summary>{t(`land.faq.q${k}`)}</summary><p>{t(`land.faq.a${k}`)}</p></details>)}</div>
        </div>
      </section>

      </main>

      <div className="hm-navy">
        <div className="hm-w end"><Grad /><h2><Em k="home.endT" /></h2><p>{t('home.endP')}</p><Link className="hm-btn" href={start} onClick={forgetPlan}>{t('land.end.cta')}</Link></div>
        <SiteFooter />
      </div>
    </div>
  )
}
