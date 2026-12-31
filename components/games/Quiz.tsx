'use client'

import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { judge, type Question } from '@/lib/games/engine'
import { Say, speak } from './Say'

/** Ten questions one after another, typed or chosen from four. */
export function Quiz({ questions, onFirstAnswer, onDone }: { questions: Question[]; onFirstAnswer: () => void; onDone: (score: number) => void }) {
  const { t } = useLanguage()
  const [at, setAt] = useState(0)
  const [typed, setTyped] = useState('')
  const [given, setGiven] = useState<string | null>(null)
  const [near, setNear] = useState(false)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const q = questions[at]
  const answered = given !== null
  const right = answered && judge(given, q) === 'right'
  const nextRef = useRef<HTMLButtonElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)

  // The pressed button disappears, so the focus has to be given a place by hand.
  useEffect(() => { if (answered) nextRef.current?.focus() }, [answered])
  useEffect(() => { if (at > 0 && q.options) titleRef.current?.focus() }, [at, q.options])

  const answer = (value: string) => {
    if (answered || !value.trim()) return
    const verdict = judge(value, q)
    // A true synonym costs nothing: the student looks for the exact word.
    if (verdict === 'near') return setNear(true)
    if (at === 0) onFirstAnswer()
    const ok = verdict === 'right'
    setNear(false)
    setGiven(value)
    setScore(s => s + (ok ? 1 : 0))
    setStreak(s => (ok ? s + 1 : 0))
  }

  const next = () => {
    if (at + 1 === questions.length) return onDone(score)
    setAt(at + 1); setTyped(''); setGiven(null); setNear(false)
    const word = questions[at + 1].say
    if (word) speak(word)
  }

  return (
    <>
      <div className="gm-count">{t('games.question', { n: String(at + 1), total: String(questions.length) })}</div>
      {q.say && <Say text={q.say} label={t('games.listen')} big />}
      <h2 ref={titleRef} tabIndex={-1} className="gm-prompt">{q.prompt || t('games.findError')}</h2>
      {q.hint && <div className="card gm-hint">{q.hint}</div>}

      {q.options ? (
        <div className="gm-options">
          {q.options.map(o => (
            <button key={o} type="button" disabled={answered} onClick={() => answer(o)}
              className={`gm-opt${answered && o === q.answer ? ' right' : answered && o === given ? ' wrong' : ''}`}>{o}{answered && (o === q.answer ? ' ✓' : o === given ? ' ✗' : '')}</button>
          ))}
        </div>
      ) : (
        // Enter checks the answer, and the next Enter moves on.
        <form onSubmit={e => { e.preventDefault(); if (answered) next(); else answer(typed) }}>
          <input key={at} className="input gm-input" value={typed} onChange={e => { setTyped(e.target.value); setNear(false) }} readOnly={answered}
            placeholder={t('games.typeWord')} aria-label={t('games.typeWord')} autoFocus autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} />
          <div role="status">{near && <div className="gm-result near">{t('games.near', { word: typed.trim() })}</div>}</div>
          {!answered && <button className="btn btn-primary" type="submit" disabled={!typed.trim()} style={{ marginTop: 12 }}>{t('games.check')}</button>}
        </form>
      )}

      {answered && (
        <div role="status" className={`gm-result ${right ? 'right' : 'wrong'}`}>
          {/* In the error game the chosen sentence is the answer: its note says it all. */}
          <b>{t(right ? 'games.right' : 'games.wrong')}</b>
          {!(q.options && !q.prompt) && !right && <> {t('games.answerWas')} <b>{q.answer}</b></>}
          {q.note && <div>{q.note}</div>}
        </div>
      )}
      {answered && (
        <div className="gm-actions">
          <button ref={nextRef} type="button" className="btn btn-primary" onClick={next}>
            {t(at + 1 === questions.length ? 'games.finish' : 'games.next')}
          </button>
        </div>
      )}

      <div className="gm-top">
        <span>{t('games.score')}: <b>{score}</b></span>
        <span>{t('games.streak')}: <b>{streak}</b></span>
      </div>
    </>
  )
}
