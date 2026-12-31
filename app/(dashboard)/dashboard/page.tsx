'use client'

import { Flame, Trophy } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { getStreakInfo, type StreakInfo } from '@/lib/services/streak'
import { getDashboardData } from '@/lib/services/progress'
import { getDailyPlan } from '@/lib/services/dailyPlan'
import type { DailySummary, DailyTask, TaskReason } from '@/lib/dailyPlan'
import { getUser } from '@/lib/services/auth'
import type { Profile } from '@/lib/types/database'
import { useIsMobile } from '@/lib/hooks/useIsMobile'
import { FreeTierBanner } from '@/components/billing/FreeTierBanner'
import { KeptEssayCard } from '@/components/dashboard/KeptEssayCard'
import { ScoreHero, Board } from '@/components/dashboard/ScoreHero'
import { Reader, Plane, Buddy } from '@/components/landing/Doodles'
import { formatWeekday } from '@/lib/i18n/format'
import { getEntitlement } from '@/lib/services/entitlement'
import { currentBands } from '@/lib/utils/currentBands'
import { SkDashboard, SkRows } from '@/components/ui/Skeleton'
import { LoadError } from '@/components/ui/LoadError'

// ── Sparkline (mini SVG line chart) ───────────────────────────────────────────
function Sparkline({ data, width = 120, height = 28 }: { data: number[]; width?: number; height?: number }) {
  if (!data.length) return null
  const min = Math.min(...data), max = Math.max(...data)
  const range = max - min || 1
  const step = width / (data.length - 1)
  const pts = data.map((v, i) => [i * step, height - ((v - min) / range) * (height - 4) - 2])
  const d = pts.map((p, i) => (i === 0 ? `M${p[0]},${p[1]}` : `L${p[0]},${p[1]}`)).join(' ')
  const area = `${d} L${width},${height} L0,${height} Z`
  return (
    <svg width={width} height={height} style={{ display: 'block' }}>
      <defs>
        <linearGradient id="sg" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.2" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#sg)" />
      <path d={d} fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

// ── Ring (SVG donut) ───────────────────────────────────────────────────────────
function Ring({ value, size = 56, stroke = 5, label }: { value: number; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const off = c - Math.max(0, Math.min(1, value)) * c
  return (
    <div style={{ position: 'relative', width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      <svg width={size} height={size}>
        <circle cx={size/2} cy={size/2} r={r} strokeWidth={stroke} fill="none" stroke="var(--border)" />
        <circle cx={size/2} cy={size/2} r={r} strokeWidth={stroke} fill="none"
          stroke="var(--accent)" strokeDasharray={c} strokeDashoffset={off}
          strokeLinecap="round" transform={`rotate(-90 ${size/2} ${size/2})`} />
      </svg>
      {label && (
        <div style={{ position: 'absolute', fontSize: size * 0.22, fontWeight: 700, textAlign: 'center', color: 'var(--text)' }}>
          {label}
        </div>
      )}
    </div>
  )
}

// ── Skill tile ─────────────────────────────────────────────────────────────────
const SKILL_HREFS: Record<string, string> = {
  listening: '/listening',
  reading:   '/reading',
  writing:   '/dashboard/writing',
  speaking:  '/dashboard/speaking',
  overall:   '/dashboard/progress',
}

const SKILL_MINUTES: Record<string, string> = { listening: '30', reading: '60', writing: '60', speaking: '11–14' }

// The picture on a skill card: one plain object per skill, drawn like the
// stickers of the home page (navy outline, one soft colour inside).
const SKILL_ART: Record<string, React.ReactNode> = {
  listening: <><path fill="none" d="M9 29v-5a15 15 0 0 1 30 0v5"/><rect x="5" y="27" width="10" height="15" rx="4.5" fill="#5fd0a0"/><rect x="33" y="27" width="10" height="15" rx="4.5" fill="#5fd0a0"/></>,
  reading:   <><path fill="#fffaf0" d="M24 13C19 9 12 9 6 11v25c6-2 13-2 18 2z"/><path fill="#ff9db5" d="M24 13c5-4 12-4 18-2v25c-6-2-13-2-18 2z"/><path fill="none" d="M11 18c3-1 6-1 9 0M11 24c3-1 6-1 9 0M28 18c3-1 6-1 9 0M28 24c3-1 6-1 9 0"/></>,
  writing:   <><path fill="#ffc94a" d="M31 7l10 10-21 21-10-10z"/><path fill="#fffaf0" d="M10 28l10 10-13 3z"/><path fill="#ff9db5" d="M31 7l3-3a3 3 0 0 1 4 0l6 6a3 3 0 0 1 0 4l-3 3z"/></>,
  speaking:  <><rect x="17" y="4" width="14" height="25" rx="7" fill="#a99af2"/><path fill="none" d="M10 23a14 14 0 0 0 28 0M24 37v7M16 44h16M22 12h4M22 18h4"/></>,
}
const SKILL_TINT: Record<string, string> = { listening: 'var(--tile-g)', reading: 'var(--tile-r)', writing: 'var(--tile-y)', speaking: 'var(--tile-v)' }

// One card per skill, each in its own soft colour: the picture, the name and
// your band. For a free account the practice is shown blurred behind a Pro lock.
function SkillTile({ skill, score, delta, locked }: { skill: string; score?: number; delta: number; locked: boolean }) {
  const { t } = useLanguage()
  const isPos = delta >= 0
  const skillLabel = t('dash.skill' + skill.charAt(0).toUpperCase() + skill.slice(1))
  const note: React.CSSProperties = { fontSize: 12, fontWeight: 600, padding: '3px 9px', borderRadius: 999, background: 'var(--bg-elev)', whiteSpace: 'nowrap' }
  return (
    <Link href={locked ? `/subscription?from=${skill}` : SKILL_HREFS[skill] ?? '/dashboard'} className="skill-tile" style={{ textDecoration: 'none', display: 'block' }}
      aria-label={locked ? `${skillLabel}: ${t('dash.proLocked')}` : undefined}>
      <div className="card" style={{ padding: 22, position: 'relative', overflow: 'hidden', height: '100%', minHeight: 178, background: SKILL_TINT[skill], display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
          <span className="ink nav-tile" style={{ flex: 'none', width: 54, height: 54, borderRadius: '50%', background: 'var(--bg-elev)', display: 'grid', placeItems: 'center', transition: 'transform .3s cubic-bezier(.3,1.6,.5,1)' }}>
            <svg width={34} height={34} viewBox="0 0 48 48" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {SKILL_ART[skill]}
            </svg>
          </span>
          {/* A closed skill keeps its drawing and name in full view: a lock in the corner, the way in at the bottom */}
          {locked ? (
            <span style={{ ...note, display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--text)' }}>
              <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>
              Pro
            </span>
          ) : delta !== 0 ? (
            <span style={{ ...note, color: isPos ? 'var(--accent)' : 'var(--text-2)' }}>{isPos ? '+' : '−'}{Math.abs(delta).toFixed(1)}</span>
          ) : (
            <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-2)', whiteSpace: 'nowrap' }}>{SKILL_MINUTES[skill]} {t('units.m')}</span>
          )}
        </div>
        <span style={{ fontSize: 16, fontWeight: 600, color: 'var(--text)', marginBottom: 14 }}>{skillLabel}</span>
        <div style={{ marginTop: 'auto' }}>
          {locked
            ? <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 40, padding: '6px 4px', borderRadius: 'var(--radius-btn)', background: 'var(--accent)', color: 'var(--accent-fg)', fontWeight: 700, fontSize: 12.5, textAlign: 'center', lineHeight: 1.2 }}>{t('dash.proCta')}</span>
            : <Board text={score && score > 0 ? score.toFixed(1) : '–'} label="" dim={!score} />}
        </div>
      </div>
    </Link>
  )
}

// ── Streak card ────────────────────────────────────────────────────────────────
const STREAK_MILESTONES = [7, 30, 100, 365]

function StreakCard({ info }: { info: StreakInfo | null }) {
  const { t, language } = useLanguage()
  const streak = info?.current ?? 0
  const best = info?.best ?? 0
  const freezes = info?.freezes ?? 0
  const todayDone = info?.todayDone ?? false
  const dailyMinutes = Math.round(info?.dailyMinutes ?? 0)
  const dailyGoal = info?.dailyGoal ?? 15
  const goalPct = dailyGoal > 0 ? Math.min(100, (dailyMinutes / dailyGoal) * 100) : 0
  const badge = [...STREAK_MILESTONES].reverse().find(m => streak >= m)
  const next = STREAK_MILESTONES.find(m => m > streak)
  // The last seven days, today on the right, counted by the server with the same
  // rule as the streak: a tick is a day that counted, a snowflake a frozen day.
  const week = info?.week?.length === 7 ? info.week : [0, 0, 0, 0, 0, 0, 0]
  const days = week.map((level, i) => {
    const d = new Date(); d.setDate(d.getDate() - (week.length - 1 - i))
    return { level, label: formatWeekday(d, language), today: i === week.length - 1 }
  })

  return (
    <div className="card cab-streak" style={{ padding: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ width: 58, height: 58, borderRadius: '50%', flexShrink: 0, background: 'var(--bg-elev)', display: 'grid', placeItems: 'center' }}>
          <Flame size={30} color="var(--warn)" fill={streak > 0 ? 'var(--warn)' : 'none'} fillOpacity={0.25} aria-hidden="true" />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-2)', letterSpacing: '0.09em', textTransform: 'uppercase' }}>{t('dash.currentStreak')}</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 2, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 44, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.05em', fontVariantNumeric: 'tabular-nums', color: 'var(--text)' }}>{streak}</span>
            <span style={{ fontSize: 15, fontWeight: 500, color: 'var(--text-2)' }}>{t('dash.dayStreak')}</span>
            {badge && <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: 'var(--bg-elev)', color: 'var(--accent)' }}>🏅 {badge}</span>}
          </div>
        </div>
        {freezes > 0 && (
          <div title={t('dash.freezesTip')} style={{ flexShrink: 0, alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 3, fontSize: 13, fontWeight: 700, color: 'var(--info)', background: 'var(--bg-elev)', padding: '4px 9px', borderRadius: 999 }}>
            ❄️ {freezes}
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6, marginTop: 20 }}>
        {days.map((d, i) => (
          <div key={i} role="img" aria-label={`${d.label}: ${d.level > 0 ? '✓' : '–'}`} style={{ display: 'grid', justifyItems: 'center', gap: 6 }}>
            <div style={{
              width: 'min(100%, 38px)', aspectRatio: '1', borderRadius: '50%', display: 'grid', placeItems: 'center',
              background: d.level === 1 ? 'var(--warn)' : 'var(--bg-elev)', fontSize: 15, lineHeight: 1,
              boxShadow: d.today ? '0 0 0 2px var(--bg-elev), 0 0 0 4px var(--warn)' : 'none',
            }}>
              {d.level === 1 && <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="var(--bg-elev)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>}
              {d.level === 2 && <span aria-hidden="true">❄️</span>}
            </div>
            <span style={{ fontSize: 11.5, fontWeight: d.today ? 700 : 500, color: d.today ? 'var(--text)' : 'var(--text-2)' }}>{d.label}</span>
          </div>
        ))}
      </div>

      {/* Today's goal */}
      <div style={{ marginTop: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12.5, marginBottom: 6 }}>
          <span style={{ color: todayDone ? 'var(--accent)' : 'var(--text)', fontWeight: 600 }}>
            {todayDone ? `✓ ${t('dash.todayDone')}` : t('dash.todayGoal', { mins: String(dailyGoal) })}
          </span>
          <span style={{ color: 'var(--text-2)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{dailyMinutes}/{dailyGoal} {t('units.m')}</span>
        </div>
        <div style={{ height: 7, background: 'var(--bg-elev)', borderRadius: 999, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${goalPct}%`, background: todayDone ? 'var(--accent)' : 'var(--warn)', borderRadius: 999, transition: 'width .4s' }}/>
        </div>
      </div>

      {(best > 0 || next) && (
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '2px 6px', fontSize: 12.5, color: 'var(--text-2)', marginTop: 12 }}>
          {best > 0 && <><Trophy size={14} aria-hidden="true" style={{ flexShrink: 0 }} /><span>{t('dash.bestStreak')}: <strong style={{ color: 'var(--text)' }}>{best}</strong></span></>}
          {best > 0 && next && <span aria-hidden="true">·</span>}
          {next && <span>{t('dash.toNextBadge', { n: String(next - streak) })}</span>}
        </div>
      )}
    </div>
  )
}

// ── Calendar heatmap ──────────────────────────────────────────────────────────
function CalendarStrip({ heatmap }: { heatmap: number[] }) {
  const { t } = useLanguage()
  // heatmap: 84 levels (0-3), index 0 = 12 weeks ago, 83 = today
  const cell = (w: number, d: number) => heatmap[w * 7 + d] ?? 0
  return (
    <div className="card" style={{ padding: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>{t('dash.practiceActivity')}</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: 'var(--text-2)' }}>
          <span>{t('dash.less')}</span>
          {[0,1,2,3].map(l => (
            <div key={l} style={{ width: 11, height: 11, borderRadius: 3, background: l === 0 ? 'var(--bg-soft)' : `color-mix(in srgb, var(--accent) ${20 + l*25}%, transparent)` }}/>
          ))}
          <span>{t('dash.more')}</span>
        </div>
      </div>
      <div style={{ width: 'fit-content', maxWidth: '100%' }}>
      <div style={{ display: 'flex', gap: 3 }}>
        {Array.from({ length: 12 }).map((_, w) => (
          <div key={w} style={{ display: 'grid', gap: 3 }}>
            {Array.from({ length: 7 }).map((_, d) => {
              const v = cell(w, d)
              return (
                <div key={d} style={{
                  width: 13, height: 13, borderRadius: 3,
                  background: v === 0 ? 'var(--bg-soft)' : `color-mix(in srgb, var(--accent) ${20 + v*25}%, transparent)`,
                }}/>
              )
            })}
          </div>
        ))}
      </div>
      <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>
        <span>{t('dash.weeksAgo')}</span><span>{t('dash.today')}</span>
      </div>
      </div>
    </div>
  )
}

// Localised label for a DB question_type (used by daily-plan targeted drills).
const QT_KEY: Record<string, string> = {
  true_false: 'qtTrueFalse', multiple_choice: 'qtMultipleChoice',
  matching: 'qtMatching', matching_headings: 'qtMatchingHeadings', fill_blank: 'qtFillBlank',
}
function qtLabel(t: (k: string) => string, type: string): string {
  return QT_KEY[type] ? t('daily.' + QT_KEY[type]) : type
}

// Per-task "why it's here" tag + the one-line rationale above today's plan.
const REASON_KEY: Record<TaskReason, string> = {
  weakest: 'daily.reasonWeakest', weak: 'daily.reasonWeak',
  maintain: 'daily.reasonMaintain', habit: 'daily.reasonHabit', mock: 'daily.reasonMock',
}
function reasonText(t: (k: string) => string, r?: TaskReason): string {
  return r ? t(REASON_KEY[r]) : ''
}
function whyToday(t: (k: string, p?: Record<string, string>) => string, s: DailySummary): string {
  const skills = s.weakest.map(k => t('dashboard.' + k)).join(', ')
  const key = s.urgency === 'high' ? 'daily.whyTodayHigh' : s.urgency === 'med' ? 'daily.whyTodayMed' : 'daily.whyTodayLow'
  return t(key, { skills })
}

// ── Today card ─────────────────────────────────────────────────────────────────
type Session = { label: string; href: string; skill: string; score?: number | null; meta?: string; reason?: string; done?: boolean }

function TodayCard({ sessions, daily, note, onToggle }: { sessions: Session[]; daily: boolean; note?: string; onToggle?: (i: number) => void }) {
  const { t } = useLanguage()
  const doneCount = sessions.filter(s => s.done).length
  const ringVal = daily && sessions.length ? doneCount / sessions.length : 0
  const allDone = daily && sessions.length > 0 && doneCount === sessions.length
  const firstOpen = sessions.findIndex(x => !x.done)

  return (
    <div className="card hub-card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: note ? 12 : 20 }}>
        <div>
          <div style={{ fontSize: 11, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-3)' }}>{t('dash.todayPlan')}</div>
          <h2 style={{ fontSize: 20, margin: '6px 0 0', fontWeight: 600, letterSpacing: '-0.015em', color: 'var(--text)' }}>
            {daily
              ? `${doneCount}/${sessions.length} ${t('plan.tasksDoneShort')}`
              : `${sessions.length} ${t('dash.sessionsQueued')}`}
          </h2>
        </div>
        <Ring value={ringVal} size={52} stroke={4} />
      </div>
      {note && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', padding: '10px 14px', marginBottom: 16, background: 'var(--accent-soft)', borderRadius: 10, fontSize: 12.5, lineHeight: 1.5, color: 'var(--text-2)' }}>
          <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: 2 }}><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
          <span>{note}</span>
        </div>
      )}
      <ol className="cab-steps">
        {sessions.map((s, i) => {
          const highlight = !s.done && (daily ? i === firstOpen : i === 0)
          const no = String(i + 1).padStart(2, '0')
          const tick = <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
          return (
            <li key={i} data-done={!!s.done}>
              {/* Daily mode: the numbered circle is also the "done" tick */}
              {daily && onToggle
                ? <button type="button" className="no" onClick={() => onToggle(i)} aria-pressed={!!s.done} aria-label={`${no} ${s.label}`}>{s.done ? tick : no}</button>
                : <span className="no">{no}</span>}
              <Link href={s.href} style={{
                display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, textDecoration: 'none', padding: '10px 14px', borderRadius: 14,
                background: highlight ? 'var(--accent-soft)' : 'transparent', opacity: s.done ? 0.6 : 1,
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15.5, fontWeight: 600, lineHeight: 1.35, color: 'var(--text)', textDecoration: s.done ? 'line-through' : 'none' }}>{s.label}</div>
                  {s.meta
                    ? <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 2 }}>{s.meta}{s.reason ? <> · <span style={{ color: 'var(--accent)' }}>{s.reason}</span></> : ''}</div>
                    : s.score != null && <div style={{ fontSize: 13, color: 'var(--text-2)', marginTop: 2 }}>{t('dash.last')}: {s.score.toFixed(1)}</div>}
                </div>
                <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={highlight ? 'var(--accent)' : 'var(--text-3)'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
              </Link>
            </li>
          )
        })}
      </ol>
      {allDone && (
        <div style={{ fontSize: 13, color: 'var(--accent)', textAlign: 'center', padding: '14px 0 0' }}>{t('plan.todayAllDone')}</div>
      )}
    </div>
  )
}

// ── Bro: the talking teacher, in the purple card of the home page ─────────────
function BroCard() {
  const { t } = useLanguage()
  return (
    <div className="cab-bro">
      <span className="ink" style={{ width: 112 }}><Buddy /></span>
      <h2 style={{ fontSize: 21, margin: '12px 0 0', letterSpacing: '-0.02em', color: 'var(--text)' }}>{t('bro.title')}</h2>
      <p style={{ fontSize: 14.5, lineHeight: 1.55, margin: '6px 0 0', color: 'var(--text-2)' }}>{t('bro.intro')}</p>
      <ul className="cab-chat" aria-hidden="true"><li>{t('home.broAsk')}</li><li lang="en">Teapot?</li><li>{t('home.broSay')}</li></ul>
      <Link href="/dashboard/bro" style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', minHeight: 46, marginTop: 18, padding: '0 24px', borderRadius: 'var(--radius-btn)', background: 'var(--accent)', color: 'var(--accent-fg)', fontWeight: 700, fontSize: 15 }}>
        {t('bro.start')} →
      </Link>
    </div>
  )
}

type Load = 'wait' | 'ok' | 'error'

// ── Main page ─────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const { t } = useLanguage()
  const router = useRouter()
  const isMobile = useIsMobile()
  const [profile, setProfile]         = useState<Profile | null>(null)
  const [scores, setScores]           = useState<Record<string, number>>({})
  const [deltas, setDeltas]           = useState<Record<string, number>>({})
  const [overall, setOverall]         = useState(0)
  const [heatmap, setHeatmap]         = useState<number[]>([])
  const [recentItems, setRecentItems] = useState<Array<{ labelKey: string; n: string | number; score: number | null; href: string; skill: string }>>([])
  const [dailyTasks, setDailyTasks]   = useState<Array<{ task: DailyTask; done: boolean }> | null>(null)
  const [dailySummary, setDailySummary] = useState<DailySummary | null>(null)
  const [dailyKey, setDailyKey]       = useState<string>('')
  const [userId, setUserId]           = useState('')
  const [streakInfo, setStreakInfo]   = useState<StreakInfo | null>(null)
  const [state, setState]             = useState<Load>('wait')
  const [planState, setPlanState]     = useState<Load>('wait')
  const [streakState, setStreakState] = useState<Load>('wait')
  const [lockedSkills, setLockedSkills] = useState<Set<string>>(new Set())
  // Plan unknown: no locks are drawn; the server checks access itself.
  useEffect(() => { getEntitlement().then(e => setLockedSkills(new Set(e.subscribed ? [] : e.locked))).catch(() => {}) }, [])

  const hour = new Date().getHours()
  const greetingTime = hour < 6 ? t('dash.greetingNight') : hour < 12 ? t('dash.greetingMorning') : hour < 18 ? t('dash.greetingAfternoon') : t('dash.greetingEvening')

  // Today's plan: the single adaptive engine shared with the Study Plan page,
  // from the weakest skills, weak question types and days to the exam.
  const loadPlan = useCallback((userId: string) => getDailyPlan(userId).then(({ tasks, summary, doneKey }) => {
    setDailyKey(doneKey)
    setDailySummary(summary)
    let done: boolean[] = []
    try { done = JSON.parse(localStorage.getItem(doneKey) ?? '[]') } catch { /* ignore */ }
    setDailyTasks(tasks.map((task, i) => ({ task, done: !!done[i] })))
    setPlanState('ok')
  }).catch(e => { console.error('[dashboard] plan failed', e); setPlanState(s => s === 'ok' ? s : 'error') }), [])

  const loadStreak = useCallback(() => getStreakInfo()
    .then(info => { setStreakInfo(info); setStreakState('ok') })
    .catch(e => { console.error('[dashboard] streak failed', e); setStreakState(s => s === 'ok' ? s : 'error') }), [])

  const load = useCallback(async () => {
    try {
      // An expired session used to `return` here with loading=true — an
      // infinite spinner. Send the user to login instead.
      const { user } = await getUser()
      if (!user) { router.replace('/login'); return }

      setUserId(user.id)
      // All three start at once and each part of the page appears when its own
      // data is here: a slow plan does not hold back the scores.
      loadPlan(user.id)
      loadStreak()
      const dashData = await getDashboardData(user.id)
      setProfile(dashData.profile)

      const bands = currentBands(dashData.bandHistory)
      setScores(bands.latest)
      setDeltas(bands.delta)
      setOverall(bands.overall)

      // Real 84-day (12-week) activity heatmap from study sessions
      const today = new Date(); today.setHours(0, 0, 0, 0)
      const mins = Array(84).fill(0) as number[]
      for (const s of (dashData.studySessions ?? [])) {
        const day = new Date(s.created_at); day.setHours(0, 0, 0, 0)
        const diff = Math.round((today.getTime() - day.getTime()) / 86400000)
        if (diff >= 0 && diff < 84) mins[83 - diff] += s.duration_minutes ?? 0
      }
      setHeatmap(mins.map(m => (m === 0 ? 0 : m < 20 ? 1 : m < 45 ? 2 : 3)))

      // Recent items from writing + speaking submissions
      const items = [
        ...dashData.writingSubmissions.slice(0, 2).map((w) => ({
          labelKey: 'dash.writingTask', n: w.task_type === '1' ? '1' : '2',
          score: w.band_score,
          href: '/dashboard/writing',
          skill: 'writing',
        })),
        ...dashData.speakingSubmissions.slice(0, 1).map((s) => ({
          labelKey: 'dash.speakingPart', n: s.part,
          score: s.band_score,
          href: '/dashboard/speaking',
          skill: 'speaking',
        })),
      ]
      setRecentItems(items.slice(0, 3))
      setState('ok')
    } catch (e) {
      console.error('[dashboard] load failed', e)
      setState('error')
    }
  }, [router, loadPlan, loadStreak])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- every setState comes after a request
  useEffect(() => { load() }, [load])

  if (state === 'wait') {
    return <SkDashboard />
  }
  if (state === 'error') {
    return <div className="hub-page"><div className="card"><LoadError onRetry={() => { setState('wait'); setPlanState('wait'); setStreakState('wait'); load() }} /></div></div>
  }

  const name = profile?.full_name?.split(' ')[0] ?? t('dash.there')
  const streak = streakInfo?.current ?? 0
  const target = profile?.target_band_score ?? 7.5

  // Today card: a freshly generated daily plan; else recent items; else defaults.
  const fallbackSessions: Session[] = recentItems.length > 0 ? recentItems.map(({ labelKey, n, ...r }) => ({ ...r, label: `${t(labelKey)} ${n}` })) : [
    { label: t('dash.listeningPractice'), href: '/listening', skill: 'listening' },
    { label: t('dash.writingTask2'), href: '/dashboard/writing', skill: 'writing' },
    { label: t('dash.vocabReview'), href: '/vocabulary', skill: 'overall' },
  ]
  const dailyMode = dailyTasks !== null && dailyTasks.length > 0
  // The wording is made here, not when the data arrives: at that moment the
  // student's language may not be known yet, and the list would stay in English.
  const todaySessions: Session[] = dailyMode ? dailyTasks!.map(({ task: tk, done }) => ({
    label: tk.qtype
      ? t('daily.typedDrill', { type: qtLabel(t, tk.qtype), skill: t('dashboard.' + tk.skill) })
      : t(`daily.${tk.skill}${tk.variant}`),
    href: tk.route,
    skill: ['vocabulary', 'mock', 'games', 'words'].includes(tk.skill) ? 'overall' : tk.skill,
    meta: `${tk.minutes} ${t('plan.min')}`,
    reason: reasonText(t, tk.reason),
    done,
  })) : fallbackSessions

  function toggleDaily(i: number) {
    setDailyTasks(prev => {
      if (!prev) return prev
      const next = prev.map((s, idx) => (idx === i ? { ...s, done: !s.done } : s))
      if (dailyKey) {
        try { localStorage.setItem(dailyKey, JSON.stringify(next.map(s => !!s.done))) } catch { /* ignore */ }
      }
      return next
    })
  }

  return (
    <div style={{ padding: isMobile ? '0 16px 80px' : '0 32px 80px' }}>
      {/* Greeting, on the colours of the home page, with its reader and paper plane */}
      <div className="cab-top" style={{ margin: isMobile ? '0 -16px 20px' : '0 -32px 28px', padding: isMobile ? '26px 16px 24px' : '40px 32px 36px' }}>
        <span className="ink"><Plane /><Reader /></span>
        <div className="txt">
        <h1 style={{ fontSize: isMobile ? 27 : 40, lineHeight: 1.1, margin: 0, color: 'var(--text)' }}>
          {greetingTime},{' '}
          <em style={{ textDecoration: 'underline', textDecorationThickness: 2, textUnderlineOffset: '0.14em', textDecorationColor: 'color-mix(in srgb, var(--accent) 35%, transparent)' }}>{name}</em>
        </h1>
        <p style={{ margin: '10px 0 0', fontSize: isMobile ? 15 : 16.5, color: 'var(--text-2)' }}>
          {t('dash.targetBand')}{' '}
          <span style={{ color: 'var(--accent)', fontWeight: 600 }}>{typeof target === 'number' ? target.toFixed(1) : target}</span>
          {streak > 0 && <> · <span style={{ color: 'var(--warn)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap', verticalAlign: 'bottom' }}><Flame size={14} aria-hidden="true" /> {streak} {t('dash.dayStreak')}</span></>}
        </p>
        </div>
      </div>

      {/* Free-tier nudge (hidden for subscribers) */}
      <FreeTierBanner />

      {/* The essay checked before sign-up, if one waits for this browser */}
      <KeptEssayCard />

      {/* Live score boards and the one next step */}
      {(() => {
        // Without the plan, or with all of it done and the free mock spent, offer what every account can open.
        const open = { label: t('dash.listeningPractice'), href: '/listening', meta: undefined }
        const next = planState === 'error' ? open : todaySessions.find(x => !x.done) ?? (lockedSkills.has('mockTests') ? open : undefined)
        return <ScoreHero current={typeof overall === 'number' && overall > 0 ? overall : null} target={typeof target === 'number' ? target : 7.5}
          complete={['listening', 'reading', 'writing', 'speaking'].every(s => (scores[s] ?? 0) > 0)}
          startHref={planState === 'wait' ? null : next?.href ?? '/mock-tests'} startLabel={next ? next.label + (next.meta ? ' · ' + next.meta : '') : t('dash.startMock')} />
      })()}

      {/* Main grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 16, marginBottom: 16 }}>
        {planState !== 'ok' ? (
          <div className="card hub-card">
            {planState === 'wait' ? <SkRows n={5} h={56} /> : <LoadError onRetry={() => { setPlanState('wait'); loadPlan(userId) }} />}
          </div>
        ) : <TodayCard sessions={todaySessions} daily={dailyMode} note={dailyMode && dailySummary ? whyToday(t, dailySummary) : undefined} onToggle={dailyMode ? toggleDaily : undefined} />}
        <BroCard />
      </div>

      {/* Skill tiles */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 150px), 1fr))', gap: 14, marginBottom: 16 }}>
        {['listening', 'reading', 'writing', 'speaking'].map(skill => (
          <SkillTile key={skill} skill={skill} score={scores[skill]} delta={deltas[skill] ?? 0} locked={lockedSkills.has(skill)} />
        ))}
      </div>

      {/* Bottom grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 16 }}>
        {streakState !== 'ok' ? (
          <div className="card hub-card">
            {streakState === 'wait' ? <SkRows n={3} h={56} /> : <LoadError onRetry={() => { setStreakState('wait'); loadStreak() }} />}
          </div>
        ) : <StreakCard info={streakInfo} />}
        <CalendarStrip heatmap={heatmap} />
      </div>
    </div>
  )
}
