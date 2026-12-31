'use client'

import { useState } from 'react'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { WORDS } from '@/lib/games/words'
import { IDIOMS } from '@/lib/games/drills'
import { Say } from '@/components/games/Say'
import '@/components/games/games.css'
import { Empty } from '@/components/ui/Empty'

const ROWS = [
  ...WORDS.map(w => ({ word: w.word, kind: w.pos as string, definition: w.definition, example: w.example, topic: w.topic as string })),
  ...IDIOMS.map(i => ({ word: i.idiom, kind: 'idiom', definition: i.meaning, example: i.example, topic: i.topic as string })),
].sort((a, b) => a.word.localeCompare(b.word))

export default function WordsPage() {
  const { t } = useLanguage()
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const rows = q
    ? ROWS.filter(r => `${r.word} ${r.definition} ${t('words.topic_' + r.topic)} ${t('words.kind_' + r.kind)}`.toLowerCase().includes(q))
    : ROWS

  return (
    <div className="hub-page">
      <h1 style={{ fontSize: 32, margin: 0, color: 'var(--text)' }}>{t('words.title')}</h1>
      <p style={{ color: 'var(--text-2)', margin: '6px 0 0' }}>{t('words.sub', { n: String(ROWS.length) })}</p>
      <input type="search" className="input gm-search" value={query} onChange={e => setQuery(e.target.value)} placeholder={t('words.search')} aria-label={t('words.search')} />
      {rows.length === 0 ? <Empty art="questions" text={t('words.none')} /> : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <table className="gm-table">
            <thead><tr><th>{t('words.word')}</th><th>{t('words.definition')}</th><th>{t('words.example')}</th><th>{t('words.topic')}</th><th>{t('words.sound')}</th></tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.word}>
                  <td lang="en">{r.word}<small>{t('words.kind_' + r.kind)}</small></td>
                  <td lang="en">{r.definition}</td>
                  <td lang="en" className="ex">{r.example}</td>
                  <td><span className="chip">{t('words.topic_' + r.topic)}</span></td>
                  <td><Say text={r.word} label={`${t('games.listen')}: ${r.word}`} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
