'use client'

import Link from 'next/link'
import { notFound, useParams } from 'next/navigation'
import { useCallback, useState } from 'react'
import dynamic from 'next/dynamic'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { buildRound, isGame, pickFive, ROUND_SIZE, type GameId, type Question } from '@/lib/games/engine'
import { Quiz } from '@/components/games/Quiz'
import { speak } from '@/components/games/Say'
import { useAccess } from '@/components/games/useFreeRound'
import { SkRows } from '@/components/ui/Skeleton'
import '@/components/games/games.css'

const FiveLetters = dynamic(() => import('@/components/games/FiveLetters').then(m => m.FiveLetters), { ssr: false, loading: () => <SkRows n={6} h={54} /> })

type Stage = { at: 'start' } | { at: 'quiz'; questions: Question[] } | { at: 'five'; answer: string } | { at: 'end'; score: number; total: number }

export default function GamePage() {
  const { game } = useParams<{ game: string }>()
  if (!isGame(game)) notFound()
  return <Game key={game} id={game} />
}

function Game({ id }: { id: GameId }) {
  const { t } = useLanguage()
  const { ready, canPlay, markPlayed } = useAccess()
  const [stage, setStage] = useState<Stage>({ at: 'start' })

  const start = () => {
    if (id === 'five') return setStage({ at: 'five', answer: pickFive() })
    const questions = buildRound(id)
    setStage({ at: 'quiz', questions })
    // Said from the click itself: some browsers stay silent otherwise.
    if (questions[0].say) speak(questions[0].say)
  }

  // The free round counts from the first answer: opening a game and leaving is free.
  const spend = useCallback(() => markPlayed(id), [markPlayed, id])
  const locked = ready && !canPlay(id)

  return (
    <div className="hub-page">
      <div className="gm-play">
        <div className="gm-top"><Link href="/games">← {t('games.all')}</Link><span>{t(`games.${id}`)}</span></div>

        {(stage.at === 'start' || stage.at === 'end') && (
          <div className="card" style={{ padding: 32, display: 'grid', gap: 14, justifyItems: 'center' }}>
            <h1 style={{ margin: 0, fontSize: 28, color: 'var(--text)' }}>
              {stage.at === 'end' ? t('games.result', { n: String(stage.score), total: String(stage.total) }) : t(`games.${id}`)}
            </h1>
            <p style={{ margin: 0, color: 'var(--text-2)' }}>{t(locked ? 'games.lockedNote' : `games.${id}-desc`)}</p>
            {locked
              ? <Link className="btn btn-primary" href="/subscription">{t('games.getPro')}</Link>
              : <button type="button" className="btn btn-primary" onClick={start} disabled={!ready}>{t(stage.at === 'end' ? 'games.again' : 'games.start')}</button>}
          </div>
        )}
        {stage.at === 'quiz' && <Quiz questions={stage.questions} onFirstAnswer={spend} onDone={score => setStage({ at: 'end', score, total: ROUND_SIZE })} />}
        {stage.at === 'five' && <FiveLetters answer={stage.answer} onFirstAnswer={spend} onDone={won => setStage({ at: 'end', score: won ? 1 : 0, total: 1 })} />}
      </div>
    </div>
  )
}
