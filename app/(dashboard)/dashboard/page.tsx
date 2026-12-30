'use client'

import { Flame, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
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
import { ScoreHero, Board } from '@/components/dashboard/ScoreHero'
import { getEntitlement } from '@/lib/services/entitlement'
import { SkDashboard } from '@/components/ui/Skeleton'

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

// ── Band predictor arc ─────────────────────────────────────────────────────────
function BandPredictor({ current = 0, target = 7.5 }: { current: number; target: number }) {
  const { t } = useLanguage()
  const MIN = 4, MAX = 9
  const clamp = (v: number) => Math.max(MIN, Math.min(MAX, v))
  const frac = (v: number) => (clamp(v) - MIN) / (MAX - MIN) // 0 (left) … 1 (right)
  const curF = current > 0 ? frac(current) : 0
  const tgtF = frac(target)

  // Semicircular gauge geometry.
  const W = 230, R = 96, cx = W / 2, cy = 116, stroke = 13
  const polar = (f: number) => {
    const a = Math.PI * (1 - f)
    return { x: cx + Math.cos(a) * R, y: cy - Math.sin(a) * R }
  }
  const arc = (f0: number, f1: number) => {
    const p0 = polar(f0), p1 = polar(f1)
    // The whole gauge is a half circle, so no segment ever exceeds 180°: the SVG
    // large-arc flag must stay 0 (1 threw the arc off the scale above band 6.5).
    return `M${p0.x.toFixed(1)},${p0.y.toFixed(1)} A${R},${R} 0 0 1 ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`
  }
  const tgt = polar(tgtF)
  const reached = current >= target && current > 0
  const gap = current > 0 && target > current ? +(target - current).toFixed(1) : 0

  return (
    <div className="card hub-card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 11, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-3)' }}>{t('dash.overallBand')}</span>
        {current > 0 && (
          <span style={{ fontSize: 11, fontWeight: 700, color: reached ? 'var(--accent)' : 'var(--text-3)' }}>
            {reached ? t('dash.targetReached') : t('dash.toTarget', { gap: gap.toFixed(1) })}
          </span>
        )}
      </div>

      <svg viewBox={`0 0 ${W} 150`} style={{ width: '100%', marginTop: 6 }}>
        <defs>
          <linearGradient id="bpg" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="var(--warn)"/>
            <stop offset="55%" stopColor="var(--accent)"/>
            <stop offset="100%" stopColor="var(--accent)"/>
          </linearGradient>
        </defs>
        <path d={arc(0, 1)} stroke="var(--bg-soft)" strokeWidth={stroke} fill="none" strokeLinecap="round"/>
        {curF > 0 && <path d={arc(0, curF)} stroke="url(#bpg)" strokeWidth={stroke} fill="none" strokeLinecap="round"/>}
        {/* target marker — a clean dot on the arc; the value sits above it unless
            it's at the far end (where it would collide with the 9.0 scale label) */}
        <circle cx={tgt.x} cy={tgt.y} r={5} fill="var(--bg-elev)" stroke="var(--text)" strokeWidth={2.5}/>
        {tgtF < 0.93 && tgtF > 0.07 && (
          <text x={tgt.x} y={tgt.y - 13} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="var(--text-2)">{target.toFixed(1)}</text>
        )}
        {/* centre value */}
        <text x={cx} y={cy - 16} textAnchor="middle" fontFamily="var(--font-display)" fontSize="46" fontWeight="600" letterSpacing="-0.04em" fill="var(--accent)">
          {current > 0 ? current.toFixed(1) : '—'}
        </text>
        <text x={cx} y={cy + 2} textAnchor="middle" fontSize="10" letterSpacing="0.06em" fill="var(--text-3)">{t('dash.band').toUpperCase()}</text>
        {/* scale ends */}
        <text x={polar(0).x} y={cy + 26} textAnchor="middle" fontSize="9" fill="var(--text-3)" fontFamily="var(--font-mono)">4.0</text>
        <text x={polar(1).x} y={cy + 26} textAnchor="middle" fontSize="9" fill="var(--text-3)" fontFamily="var(--font-mono)">9.0</text>
      </svg>
    </div>
  )
}

// ── Skill tile ─────────────────────────────────────────────────────────────────
const SKILL_ICONS: Record<string, React.ReactNode> = {
  listening: <><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1v-6h3z"/><path d="M3 19a2 2 0 0 0 2 2h1v-6H3z"/></>,
  reading:   <><path d="M4 4h7a3 3 0 0 1 3 3v13"/><path d="M20 4h-7a3 3 0 0 0-3 3"/><path d="M4 4v15a1 1 0 0 0 1 1h15"/></>,
  writing:   <path d="M14 4l6 6L9 21H3v-6z"/>,
  speaking:  <><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></>,
  overall:   <><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></>,
}

const SKILL_HREFS: Record<string, string> = {
  listening: '/listening',
  reading:   '/reading',
  writing:   '/dashboard/writing',
  speaking:  '/dashboard/speaking',
  overall:   '/dashboard/progress',
}

const SKILL_MINUTES: Record<string, string> = { listening: '30', reading: '60', writing: '60', speaking: '11–14' }

// One card per skill: what it tests, the exam format, your band as a small dot
// board. For a free account the practice is shown blurred behind a Pro lock.
function SkillTile({ skill, score, delta, locked }: { skill: string; score?: number; delta: number; locked: boolean }) {
  const { t } = useLanguage()
  const isPos = delta >= 0
  const skillLabel = t('dash.skill' + skill.charAt(0).toUpperCase() + skill.slice(1))
  return (
    <Link href={locked ? '/subscription' : SKILL_HREFS[skill] ?? '/dashboard'} className="skill-tile" style={{ textDecoration: 'none', display: 'block' }}>
      <div className="card" style={{ padding: 20, position: 'relative', overflow: 'hidden', height: '100%' }}>
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', filter: locked ? 'blur(4px)' : undefined, opacity: locked ? 0.55 : 1, pointerEvents: locked ? 'none' : undefined }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="nav-tile" style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--accent)', display: 'grid', placeItems: 'center', transition: 'transform .3s cubic-bezier(.3,1.6,.5,1)' }}>
                <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="var(--accent-fg)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  {SKILL_ICONS[skill]}
                </svg>
              </div>
              <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{skillLabel}</span>
            </div>
            {delta !== 0 ? (
              <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 999, background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                {isPos ? '+' : ''}{delta.toFixed(1)}
              </span>
            ) : (
              <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-3)', whiteSpace: 'nowrap' }}>{SKILL_MINUTES[skill]} {t('units.m')}</span>
            )}
          </div>
          <p style={{ fontSize: 13.5, lineHeight: 1.5, color: 'var(--text-2)', margin: '0 0 14px', minHeight: '3em' }}>{t('dash.skillDesc_' + skill)}</p>
          <div style={{ width: '100%', maxWidth: 150, marginTop: 'auto' }}><Board text={score && score > 0 ? score.toFixed(1) : '–'} label="" dim={!score} /></div>
        </div>
        {locked && (
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', padding: 16 }}>
            <div style={{ display: 'grid', justifyItems: 'center', gap: 10 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, background: 'var(--bg)', boxShadow: 'inset 0 0 0 1px var(--border-strong)', fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>
                <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>
                {t('dash.proLocked')}
              </span>
              <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{skillLabel}</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', minHeight: 40, padding: '0 18px', borderRadius: 'var(--radius-btn)', background: 'var(--accent)', color: 'var(--accent-fg)', fontWeight: 700, fontSize: 13 }}>{t('dash.proCta')}</span>
            </div>
          </div>
        )}
      </div>
    </Link>
  )
}

// ── Streak card ────────────────────────────────────────────────────────────────
const STREAK_MILESTONES = [7, 30, 100, 365]

function StreakCard({ info }: { info: StreakInfo | null }) {
  const { t } = useLanguage()
  const streak = info?.current ?? 0
  const best = info?.best ?? 0
  const freezes = info?.freezes ?? 0
  const todayDone = info?.todayDone ?? false
  const dailyMinutes = Math.round(info?.dailyMinutes ?? 0)
  const dailyGoal = info?.dailyGoal ?? 15
  const goalPct = dailyGoal > 0 ? Math.min(100, (dailyMinutes / dailyGoal) * 100) : 0
  const badge = [...STREAK_MILESTONES].reverse().find(m => streak >= m)
  const next = STREAK_MILESTONES.find(m => m > streak)

  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 44, height: 44, borderRadius: 12, background: 'color-mix(in srgb, var(--warn) 14%, transparent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, lineHeight: 1 }}>
          <Flame size={22} color="var(--warn)" aria-hidden="true" />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 11, color: 'var(--text-3)', letterSpacing: '0.08em' }}>{t('dash.currentStreak')}</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 28, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: 'var(--text)' }}>{streak}</span>
            <span style={{ fontSize: 13, color: 'var(--text-2)' }}>{t('dash.days')}</span>
            {badge && <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: 'var(--accent-soft)', color: 'var(--accent)' }}>🏅 {badge}</span>}
          </div>
        </div>
        {freezes > 0 && (
          <div title={t('dash.freezesTip')} style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 3, fontSize: 13, fontWeight: 700, color: 'var(--info)', background: 'color-mix(in srgb, var(--info) 12%, transparent)', padding: '4px 9px', borderRadius: 999 }}>
            ❄️ {freezes}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 3, marginTop: 16 }}>
        {Array.from({ length: 21 }).map((_, i) => (
          <div key={i} style={{
            flex: 1, height: 20, borderRadius: 3,
            background: i === Math.min(streak, 20) && streak > 0 ? 'var(--warn)' : i < Math.min(streak, 20) ? 'var(--accent)' : 'var(--border)',
          }}/>
        ))}
      </div>

      {/* Today's goal */}
      <div style={{ marginTop: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 5 }}>
          <span style={{ color: todayDone ? 'var(--accent)' : 'var(--text-2)', fontWeight: 600 }}>
            {todayDone ? `✓ ${t('dash.todayDone')}` : t('dash.todayGoal', { mins: String(dailyGoal) })}
          </span>
          <span style={{ color: 'var(--text-3)', fontVariantNumeric: 'tabular-nums' }}>{dailyMinutes}/{dailyGoal} {t('units.m')}</span>
        </div>
        <div style={{ height: 5, background: 'var(--bg-soft)', borderRadius: 999, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${goalPct}%`, background: todayDone ? 'var(--accent)' : 'var(--warn)', borderRadius: 999, transition: 'width .4s' }}/>
        </div>
      </div>

      {(best > 0 || next) && (
        <div style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 10 }}>
          {best > 0 && <><Trophy size={13} aria-hidden="true" style={{ verticalAlign: '-2px' }} /> {t('dash.bestStreak')}: <strong style={{ color: 'var(--text-2)' }}>{best}</strong></>}
          {best > 0 && next && ' · '}
          {next && t('dash.toNextBadge', { n: String(next - streak) })}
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
  const skills = s.weakest.map(k => t('dashboard.' + k)).join(' & ')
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
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 8 }}>
        {sessions.map((s, i) => {
          const highlight = !s.done && (daily ? i === firstOpen : i === 0)
          const icon = (
            <div style={{ width: 34, height: 34, borderRadius: 9, flexShrink: 0, background: highlight ? 'var(--accent)' : 'var(--bg-elev)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={highlight ? 'var(--accent-fg)' : 'var(--text-2)'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                {SKILL_ICONS[s.skill] ?? SKILL_ICONS.overall}
              </svg>
            </div>
          )
          const body = (
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)', textDecoration: s.done ? 'line-through' : 'none', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.label}</div>
              {s.meta
                ? <div style={{ fontSize: 12, color: 'var(--text-3)' }}>{s.meta}{s.reason ? <> · <span style={{ color: 'var(--accent)' }}>{s.reason}</span></> : ''}</div>
                : s.score != null && <div style={{ fontSize: 12, color: 'var(--text-3)' }}>{t('dash.last')}: {s.score.toFixed(1)}</div>}
            </div>
          )
          const rowStyle: React.CSSProperties = {
            display: 'flex', alignItems: 'center', gap: 12,
            padding: '13px 16px', borderRadius: 12,
            background: highlight ? 'var(--accent-soft)' : 'var(--bg-soft)',
            border: highlight ? '1px solid var(--accent)' : '1px solid transparent',
            opacity: s.done ? 0.6 : 1,
          }

          // Daily mode: checkbox toggles done; the rest links to the activity.
          if (daily && onToggle) {
            return (
              <div key={i} style={rowStyle}>
                <button onClick={() => onToggle(i)} aria-label="toggle" style={{
                  width: 22, height: 22, borderRadius: 7, flexShrink: 0, cursor: 'pointer', padding: 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: s.done ? 'var(--accent)' : 'transparent',
                  border: `1.5px solid ${s.done ? 'var(--accent)' : 'var(--border-strong)'}`,
                }}>
                  {s.done && <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="var(--accent-fg)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>}
                </button>
                {icon}
                <Link href={s.href} style={{ flex: 1, minWidth: 0, textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 8 }}>
                  {body}
                  <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="var(--text-3)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}><path d="M5 12h14M13 5l7 7-7 7"/></svg>
                </Link>
              </div>
            )
          }

          // Fallback mode: whole row is a link.
          return (
            <Link key={i} href={s.href} style={{ textDecoration: 'none' }}>
              <div style={rowStyle}>
                {icon}
                {body}
                {highlight && <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 4l14 8-14 8z"/></svg>}
              </div>
            </Link>
          )
        })}
        {allDone && (
          <div style={{ fontSize: 12.5, color: 'var(--accent)', textAlign: 'center', padding: '4px 0' }}>{t('plan.todayAllDone')}</div>
        )}
      </div>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const { t } = useLanguage()
  const router = useRouter()
  const isMobile = useIsMobile()
  const [profile, setProfile]         = useState<Profile | null>(null)
  const [scores, setScores]           = useState<Record<string, number>>({})
  const [deltas, setDeltas]           = useState<Record<string, number>>({})
  const [sparklines, setSparklines]   = useState<Record<string, number[]>>({})
  const [heatmap, setHeatmap]         = useState<number[]>([])
  const [recentItems, setRecentItems] = useState<Array<{ labelKey: string; n: string | number; score: number | null; href: string; skill: string }>>([])
  const [dailyTasks, setDailyTasks]   = useState<Array<{ task: DailyTask; done: boolean }> | null>(null)
  const [dailySummary, setDailySummary] = useState<DailySummary | null>(null)
  const [dailyKey, setDailyKey]       = useState<string>('')
  const [streakInfo, setStreakInfo]   = useState<StreakInfo | null>(null)
  const [loading, setLoading]         = useState(true)
  const [lockedSkills, setLockedSkills] = useState<Set<string>>(new Set())
  useEffect(() => { getEntitlement().then(e => setLockedSkills(new Set(e.subscribed ? [] : e.locked))) }, [])

  const hour = new Date().getHours()
  const greetingTime = hour < 6 ? t('dash.greetingNight') : hour < 12 ? t('dash.greetingMorning') : hour < 18 ? t('dash.greetingAfternoon') : t('dash.greetingEvening')

  useEffect(() => {
    async function load() {
      // An expired session used to `return` here with loading=true — an
      // infinite spinner. Send the user to login instead.
      const { user } = await getUser()
      if (!user) { router.replace('/login'); return }

      // The dashboard data, today's plan and the streak are independent — run them
      // in parallel instead of one after another (this was the main slowdown).
      const [dashData, daily, streak] = await Promise.all([
        getDashboardData(user.id),
        getDailyPlan(user.id).catch(() => null),
        getStreakInfo().catch(() => null),
      ])
      setProfile(dashData.profile)

      // Build latest score + real delta per skill (bandHistory is recorded_at DESC)
      const latest: Record<string, number> = {}
      const perSkill: Record<string, number[]> = {}
      for (const row of (dashData.bandHistory ?? [])) {
        if (!latest[row.skill]) latest[row.skill] = row.score
        ;(perSkill[row.skill] ??= []).push(row.score)
      }
      setScores(latest)
      const d: Record<string, number> = {}
      const sparks: Record<string, number[]> = {}
      for (const sk of Object.keys(perSkill)) {
        const arr = perSkill[sk] // newest → oldest
        d[sk] = arr.length >= 2 ? +(arr[0] - arr[1]).toFixed(1) : 0
        // Real history, oldest → newest, last 7 points (no fabricated trend).
        sparks[sk] = [...arr].reverse().slice(-7)
      }
      setDeltas(d)
      setSparklines(sparks)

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

      // Today's plan — the single adaptive engine shared with the Study Plan page:
      // weakest skills + weak question types + days-to-exam pressure.
      if (daily) {
        const { tasks, summary, doneKey } = daily
        setDailyKey(doneKey)
        setDailySummary(summary)
        let done: boolean[] = []
        try { done = JSON.parse(localStorage.getItem(doneKey) ?? '[]') } catch { /* ignore */ }
        setDailyTasks(tasks.map((task, i) => ({ task, done: !!done[i] })))
      }

      setStreakInfo(streak)
    }
    // However load() ends — success or a failed fetch — drop the spinner; the
    // page renders fine with whatever subset of the data arrived.
    load().catch(e => console.error('[dashboard] load failed', e)).finally(() => setLoading(false))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    return <SkDashboard />
  }

  const name = profile?.full_name?.split(' ')[0] ?? t('dash.there')
  const streak = streakInfo?.current ?? 0
  const target = profile?.target_band_score ?? 7.5
  const skills = ['listening', 'reading', 'writing', 'speaking'].filter(s => scores[s] != null)
  // Overall = recorded 'overall' band (from a mock band-estimate) if present, else
  // the average of the latest per-skill bands — so it shows even without one.
  const skillScores = skills.map(s => scores[s])
  const overall = scores['overall'] ?? (skillScores.length
    ? Math.round((skillScores.reduce((a, b) => a + b, 0) / skillScores.length) * 2) / 2
    : 0)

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
    skill: tk.skill === 'vocabulary' || tk.skill === 'mock' ? 'overall' : tk.skill,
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
    <div style={{ padding: isMobile ? '20px 16px 80px' : '32px 32px 80px' }}>
      {/* Free-tier nudge (hidden for subscribers) */}
      <FreeTierBanner />

      {/* Greeting */}
      <div style={{ marginBottom: isMobile ? 20 : 28 }}>
        <h1 style={{ fontSize: isMobile ? 25 : 30, letterSpacing: '-0.025em', margin: 0, fontWeight: 700, color: 'var(--text)' }}>
          {greetingTime},{' '}
          <span style={{ fontFamily: 'var(--font-display)', fontStyle: 'normal', color: 'var(--accent)' }}>{name}.</span>
        </h1>
        <p style={{ margin: '6px 0 0', fontSize: 15, color: 'var(--text-2)' }}>
          {t('dash.targetBand')}{' '}
          <span style={{ color: 'var(--accent)', fontWeight: 600 }}>{typeof target === 'number' ? target.toFixed(1) : target}</span>
          {streak > 0 && <> · <span style={{ color: 'var(--warn)', fontWeight: 600 }}><Flame size={14} aria-hidden="true" style={{ verticalAlign: '-2px' }} /> {streak} {t('dash.dayStreak')}</span></>}
        </p>
      </div>

      {/* Live score boards and the one next step */}
      {(() => {
        const next = todaySessions.find(x => !x.done)
        return <ScoreHero current={typeof overall === 'number' && overall > 0 ? overall : null} target={typeof target === 'number' ? target : 7.5}
          startHref={next?.href ?? '/mock-tests'} startLabel={next ? next.label + (next.meta ? ' · ' + next.meta : '') : t('dash.startMock')} />
      })()}

      {/* Main grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 16, marginBottom: 16 }}>
        <TodayCard sessions={todaySessions} daily={dailyMode} note={dailyMode && dailySummary ? whyToday(t, dailySummary) : undefined} onToggle={dailyMode ? toggleDaily : undefined} />
        <BandPredictor current={overall} target={typeof target === 'number' ? target : 7.5} />
      </div>

      {/* Skill tiles */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))', gap: 14, marginBottom: 16 }}>
        {['listening', 'reading', 'writing', 'speaking'].map(skill => (
          <SkillTile key={skill} skill={skill} score={scores[skill]} delta={deltas[skill] ?? 0} locked={lockedSkills.has(skill)} />
        ))}
      </div>

      {/* Bottom grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 16 }}>
        <StreakCard info={streakInfo} />
        <CalendarStrip heatmap={heatmap} />
      </div>
    </div>
  )
}
