'use client'

import { useEffect, useRef } from 'react'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import type { NavQuestion } from '@/components/mock/ExamQuestionNav'

/**
 * The check before a Reading or Listening test is handed in: every question
 * number, the unanswered ones marked, a tap on a number goes back to it. A
 * native <dialog> keeps focus inside, closes on Escape and returns focus to the
 * Submit button by itself.
 */
export function SubmitReview({ open, questions, answers, flags = [], partLabel, submitting, onJump, onClose, onSubmit }: {
  open: boolean
  questions: NavQuestion[]
  answers: Record<string, string>
  flags?: number[]
  partLabel: string
  submitting: boolean
  onJump: (q: NavQuestion) => void
  onClose: () => void
  onSubmit: () => void
}) {
  const { t } = useLanguage()
  const ref = useRef<HTMLDialogElement>(null)
  // Where the press began: a press inside the card that ends outside it is not a click on the page around.
  const pressedOutside = useRef(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  const parts = [...new Set(questions.map(q => q.part))]
  const empty = questions.filter(q => !answers[q.id])

  return (
    <dialog ref={ref} className="submit-review" aria-labelledby="submit-review-title" aria-describedby="submit-review-sum" onClose={onClose}
      onPointerDown={e => { pressedOutside.current = e.target === ref.current }}
      // Enter held down on "Submit" keeps firing: it opened this check and must not press anything in it.
      onKeyDown={e => { if (e.repeat && e.key === 'Enter') e.preventDefault() }}
      // A click on the dimmed page around the card closes it, like Escape. The second
      // click of a double click on "Submit" lands there too, and must not close it.
      onClick={e => { if (e.target === ref.current && pressedOutside.current && e.detail < 2) onClose() }}>
      <div className="submit-review-card">
        <h2 id="submit-review-title">{t('submitReview.title')}</h2>
        <p id="submit-review-sum" className="submit-review-sum" data-empty={empty.length > 0}>
          {empty.length > 0
            ? t('submitReview.empty', { n: String(empty.length), m: String(questions.length) })
            : t('submitReview.allDone', { m: String(questions.length) })}
        </p>
        {empty.length > 0 && <p className="submit-review-hint">{t('submitReview.hint')}</p>}

        <div className="submit-review-parts">
          {parts.map(part => (
            <div key={part} className="submit-review-part">
              <strong id={`submit-review-part-${part}`}>{partLabel} {part}</strong>
              <div role="group" aria-labelledby={`submit-review-part-${part}`}>
                {questions.filter(q => q.part === part).map(q => {
                  const done = !!answers[q.id]
                  const flagged = flags.includes(q.number)
                  const state = [done ? t('mockExam.answered') : t('mockExam.notAnswered'), flagged ? t('mockExam.flagged') : ''].filter(Boolean).join(', ')
                  return (
                    <button key={q.id} type="button" data-done={done} data-flag={flagged} aria-label={`${q.number}, ${state}`}
                      onClick={() => { onClose(); onJump(q) }}>
                      {q.number}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="submit-review-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>{t('submitReview.back')}</button>
          <button type="button" className="btn btn-primary" disabled={submitting} onClick={onSubmit}>
            {submitting ? t('submitReview.submitting') : empty.length > 0 ? t('submitReview.submitAnyway') : t('submitReview.submit')}
          </button>
        </div>
      </div>
    </dialog>
  )
}
