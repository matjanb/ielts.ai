'use client'

import { useCallback, useEffect, useState } from 'react'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { markGuess, TRIES, type Mark } from '@/lib/games/engine'
// This file is itself loaded only when the letter game starts, with the word list.
import { isKnownWord } from '@/lib/games/fiveWords'

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']
const RANK: Record<Mark, number> = { miss: 1, near: 2, hit: 3 }

/** Guess a hidden five-letter word in six tries; the colours say how close. */
export function FiveLetters({ answer, onFirstAnswer, onDone }: { answer: string; onFirstAnswer: () => void; onDone: (won: boolean) => void }) {
  const { t } = useLanguage()
  const [guesses, setGuesses] = useState<string[]>([])
  const [now, setNow] = useState('')
  const [unknown, setUnknown] = useState('')
  const won = guesses.at(-1) === answer
  const over = won || guesses.length === TRIES

  const press = useCallback((key: string) => {
    if (over) return
    if (key === 'Enter') {
      if (now.length !== 5) return
      // A row is spent only on a real word.
      if (!isKnownWord(now)) return setUnknown(now)
      if (guesses.length === 0) onFirstAnswer()
      setGuesses(g => [...g, now]); setNow('')
    } else if (key === 'Backspace') setNow(n => n.slice(0, -1))
    else if (/^[a-z]$/i.test(key)) setNow(n => (n + key.toLowerCase()).slice(0, 5))
    setUnknown('')
  }, [now, over, guesses.length, onFirstAnswer])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      // Typing in the search window or any field is not a guess.
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable=true]')) return
      // Enter on a focused button already clicks it.
      if (e.key === 'Enter' && e.target instanceof HTMLButtonElement) return
      // Without this the Enter that ends the game also clicks the button that appears.
      if (e.key === 'Enter') { e.preventDefault(); if (e.repeat) return }
      // A Russian or Kazakh keyboard layout: take the physical key.
      const latin = e.key.length === 1 && !/[a-z]/i.test(e.key) && e.code.startsWith('Key')
      press(latin ? e.code.slice(3) : e.key)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [press])

  const known: Record<string, Mark> = {}
  for (const g of guesses) markGuess(g, answer).forEach((m, i) => {
    if (!known[g[i]] || RANK[m] > RANK[known[g[i]]]) known[g[i]] = m
  })

  return (
    <>
      <div className="gm-board">
        {Array.from({ length: TRIES }, (_, r) => {
          const word = guesses[r] ?? (r === guesses.length ? now : '')
          const marks = guesses[r] ? markGuess(guesses[r], answer) : []
          return (
            <div key={r} className="gm-row">
              {Array.from({ length: 5 }, (_, c) => (
                <div key={c} className={`gm-cell ${marks[c] ?? ''}`} role={marks[c] ? 'img' : undefined} aria-label={marks[c] ? `${word[c]} ${t('games.mark_' + marks[c])}` : undefined}>{word[c]}</div>
              ))}
            </div>
          )
        })}
      </div>

      <div role="status" className="gm-over">{unknown && <div className="gm-result near">{t('games.unknownWord', { word: unknown.toUpperCase() })}</div>}</div>

      <div role="status" className="sr-only">
        {guesses.length > 0 && !over && markGuess(guesses[guesses.length - 1], answer).map((m, i) => `${guesses[guesses.length - 1][i]} ${t('games.mark_' + m)}`).join(', ')}
      </div>

      {over ? (
        <>
          <div role="status" className={`gm-result ${won ? 'right' : 'wrong'}`}>
            <b>{t(won ? 'games.right' : 'games.wrong')}</b> {t('games.answerWas')} <b>{answer}</b>
          </div>
          <div className="gm-actions"><button type="button" className="btn btn-primary" onClick={() => onDone(won)} autoFocus>{t('games.finish')}</button></div>
        </>
      ) : (
        // A clicked key must not take the focus, or Enter would press it again.
        <div className="gm-keys" onMouseDown={e => e.preventDefault()}>
          {ROWS.map((row, i) => (
            <div key={row} className="gm-keyrow">
              {i === 2 && <button type="button" className="gm-key wide" onClick={() => press('Enter')}>OK</button>}
              {[...row].map(ch => <button key={ch} type="button" className={`gm-key ${known[ch] ?? ''}`} aria-label={known[ch] ? `${ch} ${t('games.mark_' + known[ch])}` : undefined} onClick={() => press(ch)}>{ch}</button>)}
              {i === 2 && <button type="button" className="gm-key wide" aria-label={t('games.erase')} onClick={() => press('Backspace')}>⌫</button>}
            </div>
          ))}
        </div>
      )}
    </>
  )
}
