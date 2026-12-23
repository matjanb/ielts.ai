'use client'

import { useCallback, useEffect, useRef, useState, type RefObject, type SyntheticEvent } from 'react'
import { Bookmark } from 'lucide-react'
import { useLanguage } from '@/lib/i18n/LanguageContext'

export interface NavQuestion { id: string; number: number; part: number }

/**
 * Remembers which question the student is on and jumps to any other one. Every
 * question block carries data-q with its number (or numbers, for "choose TWO").
 */
export function useQuestionJump(container: RefObject<HTMLElement | null>, openPart: (part: number) => void) {
  const [current, setCurrent] = useState(1)
  const [request, setRequest] = useState<{ n: number } | null>(null)

  const jump = useCallback((q: NavQuestion) => {
    openPart(q.part)
    setCurrent(q.number)
    setRequest({ n: q.number })
  }, [openPart])

  // Runs after the part has been drawn.
  useEffect(() => {
    if (!request) return
    const el = container.current?.querySelector<HTMLElement>(`[data-q~="${request.n}"]`)
    if (!el) return
    el.scrollIntoView({ block: 'center' })
    const field = el.matches('input,select,textarea') ? el : el.querySelector<HTMLElement>('input,select,textarea,button')
    field?.focus({ preventScroll: true })
  }, [request, container])

  const track = useCallback((e: SyntheticEvent) => {
    const numbers = (e.target as HTMLElement).closest?.<HTMLElement>('[data-q]')?.dataset.q?.split(' ').map(Number)
    if (numbers?.length) setCurrent(c => numbers.includes(c) ? c : numbers[0])
  }, [])

  return { current, jump, track }
}

/** The bottom bar of the computer exam: question numbers of the open part, progress of the others. */
export function ExamQuestionNav({ questions, answers, flags, current, activePart, partLabel, onJump, onOpenPart, onToggleFlag }: {
  questions: NavQuestion[]
  answers: Record<string, string>
  flags: number[]
  current: number
  activePart: number
  partLabel: string
  onJump: (q: NavQuestion) => void
  onOpenPart: (part: number) => void
  onToggleFlag: (n: number) => void
}) {
  const { t } = useLanguage()
  const activeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => { activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [current, activePart])

  const parts = [...new Set(questions.map(q => q.part))]
  const flagged = flags.includes(current)

  return (
    <nav aria-label={t('mockExam.questions')} className="exam-nav">
      <button type="button" aria-pressed={flagged} onClick={() => onToggleFlag(current)} className="exam-nav-flag" data-on={flagged}>
        <Bookmark size={14} fill={flagged ? 'currentColor' : 'none'} />
        {t('mockExam.reviewLater', { n: String(current) })}
      </button>
      <div className="exam-nav-parts">
        {parts.map(part => {
          const own = questions.filter(q => q.part === part)
          const done = own.filter(q => answers[q.id]).length
          const marked = own.some(q => flags.includes(q.number))
          if (part !== activePart) {
            return (
              <button key={part} type="button" className="exam-nav-part" onClick={() => onOpenPart(part)}>
                <strong>{partLabel} {part}</strong>
                <span>{t('mockExam.doneOf', { n: String(done), m: String(own.length) })}{marked ? ' •' : ''}</span>
              </button>
            )
          }
          return (
            <div key={part} className="exam-nav-open">
              <strong>{partLabel} {part}</strong>
              {own.map(q => {
                const isFlagged = flags.includes(q.number)
                const state = [answers[q.id] ? t('mockExam.answered') : t('mockExam.notAnswered'), isFlagged ? t('mockExam.flagged') : ''].filter(Boolean).join(', ')
                return (
                  <button key={q.id} type="button" ref={q.number === current ? activeRef : undefined} onClick={() => onJump(q)}
                    aria-label={`${q.number}, ${state}`} aria-current={q.number === current || undefined}
                    className="exam-nav-q" data-done={!!answers[q.id]} data-flag={isFlagged}>
                    {q.number}
                  </button>
                )
              })}
            </div>
          )
        })}
      </div>
      <style>{`
        .exam-nav { flex-shrink: 0; display: flex; align-items: center; gap: 12px; padding: 8px 16px calc(8px + env(safe-area-inset-bottom)); background: var(--bg-elev); border-top: 1px solid var(--border-strong); }
        .exam-nav button { cursor: pointer; font: inherit; color: var(--text); background: transparent; border: 1px solid transparent; }
        .exam-nav button:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
        .exam-nav-flag { order: 2; flex-shrink: 0; display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 12px !important; border-color: var(--border-strong) !important; border-radius: 8px; font-size: 12.5px !important; font-weight: 600 !important; }
        .exam-nav-flag[data-on="true"] { background: var(--accent-soft) !important; border-color: var(--accent) !important; }
        .exam-nav-parts { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; overflow-x: auto; }
        .exam-nav-part { flex: 1 0 auto; min-height: 36px; padding: 0 12px !important; border-radius: 8px; font-size: 12.5px !important; white-space: nowrap; }
        .exam-nav-part span { margin-left: 8px; color: var(--text-3); font-variant-numeric: tabular-nums; }
        .exam-nav-part:hover { background: var(--bg-soft) !important; }
        .exam-nav-open { flex: 1 0 auto; display: flex; align-items: center; gap: 3px; font-size: 12.5px; white-space: nowrap; }
        .exam-nav-open strong { margin-right: 8px; }
        .exam-nav-q { min-width: 30px; height: 32px; padding: 0 4px; border-radius: 6px; font-size: 13px !important; font-variant-numeric: tabular-nums; border-bottom: 3px solid transparent !important; }
        .exam-nav-q:hover { background: var(--bg-soft) !important; }
        .exam-nav-q[data-done="true"] { font-weight: 700 !important; border-bottom-color: var(--accent) !important; }
        .exam-nav-q[data-flag="true"] { border-radius: 999px; background: var(--accent-soft) !important; box-shadow: inset 0 0 0 1.5px var(--accent); }
        .exam-nav-q[aria-current] { box-shadow: inset 0 0 0 2px var(--text); }
        @media (max-width: 767px) {
          .exam-nav { flex-direction: column; align-items: stretch; gap: 6px; padding: 6px 10px calc(6px + env(safe-area-inset-bottom)); }
          .exam-nav-parts { flex: none; flex-wrap: wrap; gap: 4px; overflow: visible; }
          .exam-nav-open { order: -1; flex: 1 0 100%; overflow-x: auto; padding-bottom: 2px; }
          .exam-nav-q { min-width: 34px; height: 38px; }
          .exam-nav-part { flex: 1 1 0; padding: 0 4px !important; font-size: 11.5px !important; }
          .exam-nav-part span { margin-left: 4px; }
          .exam-nav-flag { order: 0; justify-content: center; }
        }
      `}</style>
    </nav>
  )
}
