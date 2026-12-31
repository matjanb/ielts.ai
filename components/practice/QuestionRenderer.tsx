'use client'

import type { CSSProperties } from 'react'
import type { Question } from '@/lib/types/database'
import { isAnswerCorrect } from '@/lib/utils/answerChecking'
import { parseMcOptions, mcQuestionText, parseImageUrl } from '@/lib/utils/mcOptions'
import { splitInstruction } from '@/lib/utils/readingInstruction'
import { letterRange, type PoolItem } from '@/lib/utils/matching'
import { useLanguage, htmlLang } from '@/lib/i18n/LanguageContext'
import { TestImage } from '@/components/ui/TestImage'

/* Strip a leading "[...]" instruction block from the question text. */
function stripPrefix(text: string): string {
  return text.replace(/^\[[\s\S]*?\]\s*/, '').trim()
}
function bracket(text: string): string | null {
  const m = text.match(/^\[([\s\S]*?)\]/)
  return m ? m[1] : null
}
/* Parse "A=Foo B=Bar" / "i=Foo ii=Bar" option lists into {key,label}. */
function parseKeyed(src: string): { key: string; label: string }[] {
  const out: { key: string; label: string }[] = []
  const re = /([A-Za-z]{1,4})=\s*(.*?)(?=\s+[A-Za-z]{1,4}=|$)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(src))) out.push({ key: m[1], label: m[2].trim() })
  return out
}

/* "Match each person to a comment A–G": the box of letters, put on every question by withPools(). */
function matchingPool(q: Question): PoolItem[] | null {
  const o = q.options as { pool?: PoolItem[]; format?: string } | null
  return o?.format === 'matching_pool' && Array.isArray(o.pool) ? o.pool : null
}

const selectStyle: CSSProperties = {
  padding: '8px 12px', borderRadius: 8, fontSize: 14,
  border: '1px solid var(--field-line)', background: 'var(--bg-elev)',
  color: 'var(--text)', outline: 'none', cursor: 'pointer', width: '100%', maxWidth: 480,
}
const inputStyle: CSSProperties = {
  padding: '9px 12px', borderRadius: 8, fontSize: 14,
  border: '1px solid var(--field-line)', background: 'var(--bg-elev)',
  color: 'var(--text)', outline: 'none', width: '100%', maxWidth: 360,
}

// Visual state of a selectable option (card / button / tile).
type OptState = 'idle' | 'selected' | 'correct' | 'wrong'
function optColors(state: OptState): { border: string; bg: string; fg: string } {
  switch (state) {
    case 'correct': return { border: 'var(--accent)', bg: 'color-mix(in srgb, var(--accent) 14%, transparent)', fg: 'var(--accent)' }
    case 'wrong':   return { border: 'var(--danger)', bg: 'color-mix(in srgb, var(--danger) 12%, transparent)', fg: 'var(--danger)' }
    case 'selected':return { border: 'var(--accent)', bg: 'var(--accent-soft)', fg: 'var(--accent)' }
    default:        return { border: 'var(--border)', bg: 'var(--bg-elev)', fg: 'var(--text)' }
  }
}

export function QuestionRenderer({
  question, value, onChange, revealed = false,
}: {
  question: Question
  value: string
  onChange: (v: string) => void
  revealed?: boolean
}) {
  const { t, language } = useLanguage()
  // The test is English; the hints around it are in the student's language.
  const own = htmlLang(language)
  const name = `Question ${question.question_number}`
  const type = question.question_type
  const correctAns = question.correct_answer ?? ''
  const isCorrect = revealed && isAnswerCorrect(value, correctAns)

  // Resolve the visual state of one option given the user's value + reveal mode.
  const stateOf = (optValue: string): OptState => {
    const selected = value === optValue
    if (!revealed) return selected ? 'selected' : 'idle'
    if (isAnswerCorrect(optValue, correctAns)) return 'correct'
    return selected ? 'wrong' : 'idle'
  }

  const qText = type === 'multiple_choice' ? mcQuestionText(question.question_text) : stripPrefix(question.question_text)

  // Gap-fill answers are marked by the word limit, so it has to be on screen.
  // So does the task of a matching question, up to its list "A=… B=…", which is in the menu.
  const matching = type === 'matching' || type === 'matching_headings'
  const hint = type === 'fill_blank' ? splitInstruction(question.question_text).instruction
    : matching ? (bracket(question.question_text) ?? '').split(/\s[A-Za-z]{1,4}=/)[0] : ''

  let input: React.ReactNode = null
  let shownAnswer = correctAns // a letter alone says little: its text goes with it

  // ── True / False / Not Given  (or Yes / No / Not Given) ───────────────────
  if (type === 'true_false') {
    const br = bracket(question.question_text) ?? ''
    const opts = /\btrue\b/i.test(br) ? ['TRUE', 'FALSE', 'NOT GIVEN'] : ['YES', 'NO', 'NOT GIVEN']
    input = (
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {opts.map(opt => {
          const c = optColors(stateOf(opt))
          return (
            <button
              key={opt}
              type="button" aria-pressed={value === opt}
              onClick={() => !revealed && onChange(opt)}
              disabled={revealed}
              style={{
                flex: '1 1 0', minWidth: 96, padding: '11px 12px', borderRadius: 10,
                fontSize: 13.5, fontWeight: 700, letterSpacing: '0.01em',
                border: `1.5px solid ${c.border}`, background: c.bg, color: c.fg,
                cursor: revealed ? 'default' : 'pointer', transition: 'all .15s',
              }}
            >
              {opt}
            </button>
          )
        })}
      </div>
    )

  // ── Matching pool (choose a letter A–G from a shared option box) ──────────
  } else if (matchingPool(question)) {
    const pool = matchingPool(question)!
    const right = pool.find(p => p.key === correctAns)
    if (right?.text) shownAnswer = `${right.key} — ${right.text}`
    input = (
      <select aria-label={name} value={value} onChange={e => onChange(e.target.value)} disabled={revealed} style={selectStyle}>
        <option value="" lang={own}>{t('practice.qrSelect')}</option>
        {pool.map(p => <option key={p.key} value={p.key}>{p.key} — {p.text}</option>)}
      </select>
    )

  // ── Multiple choice  (text cards, single-image, or per-option image tiles) ─
  } else if (type === 'multiple_choice') {
    const options = parseMcOptions(question)
    const { singleImage, optionImages } = parseImageUrl(question.image_url)

    if (options.length === 0) {
      // Nothing parseable — last-resort free text so the question is still answerable.
      input = <input aria-label={name} value={value} onChange={e => onChange(e.target.value)} disabled={revealed} style={inputStyle} placeholder={t('practice.qrYourAnswer')} />
    } else if (optionImages.length > 0) {
      // Each option is its own picture: a tile grid with a letter badge.
      input = (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
          {options.map((opt, i) => {
            const c = optColors(stateOf(opt.value))
            return (
              <button key={opt.value} type="button" aria-pressed={value === opt.value} onClick={() => !revealed && onChange(opt.value)} disabled={revealed}
                style={{ display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden', borderRadius: 12,
                  border: `2px solid ${c.border}`, background: c.bg, cursor: revealed ? 'default' : 'pointer', transition: 'all .15s' }}>
                {optionImages[i] && (
                  <TestImage src={optionImages[i]} alt={`Option ${opt.letter}`} cover />
                )}
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', fontSize: 13, fontWeight: 700, color: c.fg }}>
                  <Chip letter={opt.letter} state={stateOf(opt.value)} /> {opt.text !== opt.letter ? opt.text : ''}
                </span>
              </button>
            )
          })}
        </div>
      )
    } else {
      // Text cards. If there's a single shared image (e.g. a labelled diagram),
      // show it above and the options carry only their letters.
      input = (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {singleImage && (
            <TestImage src={singleImage} alt="Question image" style={{ borderRadius: 10, border: '1px solid var(--border)' }} />
          )}
          {options.map(opt => {
            const c = optColors(stateOf(opt.value))
            const labelText = opt.text && opt.text !== opt.letter ? opt.text : ''
            return (
              <button key={opt.value} type="button" aria-pressed={value === opt.value} onClick={() => !revealed && onChange(opt.value)} disabled={revealed}
                style={{ width: '100%', textAlign: 'left', display: 'flex', alignItems: 'flex-start', gap: 12,
                  padding: '11px 14px', borderRadius: 11, fontSize: 14, lineHeight: 1.45,
                  border: `1.5px solid ${c.border}`, background: c.bg, color: c.fg,
                  cursor: revealed ? 'default' : 'pointer', transition: 'all .15s' }}>
                <Chip letter={opt.letter} state={stateOf(opt.value)} />
                {labelText && <span style={{ marginTop: 1 }}>{labelText}</span>}
              </button>
            )
          })}
        </div>
      )
    }

  // ── Matching / Matching headings (keyed dropdown — up to 8 options) ────────
  } else if (matching) {
    const task = bracket(question.question_text) ?? ''
    const listed = parseKeyed(task)
    const opts = listed.length > 0 ? listed : letterRange(task).map(key => ({ key, label: '' }))
    const right = opts.find(o => o.key === correctAns)
    if (right?.label) shownAnswer = `${right.key} — ${right.label}`
    input = opts.length > 0 ? (
      <select aria-label={name} value={value} onChange={e => onChange(e.target.value)} disabled={revealed} style={selectStyle}>
        <option value="" lang={own}>{t('practice.qrSelect')}</option>
        {opts.map(o => <option key={o.key} value={o.key}>{o.label ? `${o.key} — ${o.label}` : o.key}</option>)}
      </select>
    ) : (
      <input aria-label={name} value={value} onChange={e => onChange(e.target.value)} disabled={revealed} style={inputStyle} placeholder={t('practice.qrYourAnswer')} />
    )

  // ── Fill in the blank / anything else (free text, optional diagram) ───────
  } else {
    input = (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {question.image_url && (
          <TestImage src={question.image_url} alt="Question diagram" style={{ borderRadius: 10, border: '1px solid var(--border)' }} />
        )}
        <input aria-label={name} value={value} onChange={e => onChange(e.target.value)} disabled={revealed} style={inputStyle} placeholder={t('practice.qrType')} />
      </div>
    )
  }

  return (
    <div style={{
      padding: 14, borderRadius: 10, border: '1px solid var(--border)',
      background: revealed ? (isCorrect ? 'color-mix(in srgb, var(--accent) 7%, transparent)' : 'color-mix(in srgb, var(--danger) 7%, transparent)') : 'var(--bg-elev)',
    }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <span style={{ flexShrink: 0, fontSize: 12, fontWeight: 700, color: 'var(--text-3)', fontVariantNumeric: 'tabular-nums', marginTop: 2 }}>
          Q{question.question_number}
        </span>
        <div lang="en" style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {hint && <p style={{ margin: 0, fontSize: 12.5, fontStyle: 'italic', lineHeight: 1.5, color: 'var(--text-3)' }}>{hint}</p>}
          {qText && <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: 'var(--text)' }}>{qText}</p>}
          {input}
          {revealed && !isCorrect && (
            <div lang={own} style={{ fontSize: 12.5, color: 'var(--danger)' }}>
              {t('practice.qrCorrect')}: <strong lang="en" style={{ color: 'var(--text)' }}>{shownAnswer}</strong>
            </div>
          )}
        </div>
        {revealed && (
          <span style={{ flexShrink: 0, fontSize: 16, lineHeight: 1, marginTop: 2 }}>{isCorrect ? '✅' : '❌'}</span>
        )}
      </div>
    </div>
  )
}

/* Letter badge (A/B/C/D) shown on every option. */
function Chip({ letter, state }: { letter: string; state: OptState }) {
  const active = state === 'selected' || state === 'correct' || state === 'wrong'
  const bg = state === 'wrong' ? 'var(--danger)' : active ? 'var(--accent)' : 'var(--bg-soft)'
  const fg = active ? 'var(--accent-fg)' : 'var(--text-2)'
  return (
    <span style={{
      flexShrink: 0, width: 22, height: 22, borderRadius: 7, display: 'inline-flex',
      alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 800,
      background: bg, color: fg,
    }}>
      {letter}
    </span>
  )
}
