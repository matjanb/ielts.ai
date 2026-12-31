'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getUser } from '@/lib/services/auth'
import { track } from '@/lib/analytics/track'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { useIsMobile } from '@/lib/hooks/useIsMobile'
import { AiScoreNote } from '@/components/ui/AiScoreNote'
import { AttemptMistakes } from '@/components/test/MistakeReview'
import { openMock, getMockAttempts, type MockAttempts } from '@/lib/services/mock'
import { saveCurrentMock, clearCurrentMock, type CurrentMock, type MockEssays, type MockSkill } from '@/lib/mock/current'
import { ListeningExam } from '@/app/(dashboard)/listening/[testId]/page'
import { ReadingExam } from '@/app/(dashboard)/reading/[testId]/page'
import { MockWriting } from '@/components/mock/MockWriting'
import { MockSpeaking } from '@/components/mock/MockSpeaking'
import { clearSections } from '@/lib/mock/section'
import { Grad } from '@/components/landing/Doodles'
import { LoadError } from '@/components/ui/LoadError'

// IELTS order. A mock always includes Speaking (AI flow); the other three are
// included only when the composer picked a test for them.
const ORDER: MockSkill[] = ['listening', 'reading', 'writing', 'speaking']

function stepsOf(m: CurrentMock): MockSkill[] {
  return ORDER.filter(s =>
    s === 'listening' ? !!m.listeningTestId :
    s === 'reading'   ? !!m.readingTestId :
    s === 'writing'   ? !!m.writingTestId :
    true // speaking
  )
}

class OtherAccount extends Error {}
class NotCounted extends Error {}

export default function MockRunPage() {
  const { t } = useLanguage()
  const router = useRouter()
  const isMobile = useIsMobile()
  const [mock, setMock] = useState<CurrentMock | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [state, setState] = useState<'wait' | 'ok' | 'error'>('wait')
  const [saveFailed, setSaveFailed] = useState(false)
  const [notCounted, setNotCounted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [stepIdx, setStepIdx] = useState(0)
  const [bands, setBands] = useState<Partial<Record<MockSkill, number>>>({})
  const [leaving, setLeaving] = useState(false)
  const [attempts, setAttempts] = useState<MockAttempts>({})
  const savedRef = useRef(false)
  const startedTracked = useRef(false)

  // Without the account the mock would run to the end and its result be lost.
  const load = useCallback(async () => {
    const { user } = await getUser()
    if (!user) { router.replace('/login'); return }
    const m = await openMock(user.id)
    if (m) {
      // Resume after a refresh: sections completed in THIS mock come from the
      // stored mock record (authoritative for writing/speaking, whose
      // submissions have no test id); listening/reading are additionally
      // recoverable from completed attempts on the chosen tests.
      const done = await getMockAttempts({
        userId: user.id,
        listeningTestId: m.listeningTestId,
        readingTestId: m.readingTestId,
        since: m.startedAt,
      })
      const fromDb = Object.fromEntries(Object.entries(done).map(([skill, a]) => [skill, a.band]))
      const p: Partial<Record<MockSkill, number>> = { ...fromDb, ...(m.progress ?? {}) }
      const order = stepsOf(m)
      const firstOpen = order.findIndex(s => p[s] == null)
      setBands(p)
      setStepIdx(firstOpen === -1 ? order.length : firstOpen)
      // Once per mock, not once per page load: resumes and refreshes used to
      // re-fire this and inflate "started" against "completed".
      if (!m.startTracked && !startedTracked.current) {
        startedTracked.current = true
        track('mock_test_started', { skills: order })
        m.startTracked = true
        saveCurrentMock(user.id, m)
      }
    }
    setMock(m)
    setUserId(user.id)
    setState('ok')
  }, [router])
  useEffect(() => { load().catch(() => setState('error')) }, [load])

  const steps: MockSkill[] = mock ? stepsOf(mock) : []

  const allDone = steps.length > 0 && stepIdx >= steps.length
  // Overall is a plain average of the section bands (no AI, no tokens), and only
  // exists once every section of this mock is complete.
  const overall = allDone
    ? Math.round((steps.reduce((a, s) => a + (bands[s] ?? 0), 0) / steps.length) * 2) / 2
    : null

  // The server dedupes on the mock id (so an F5 of this screen can't append a
  // duplicate history row) and keeps no overall for partial mocks, whose 1-2
  // section average isn't a real IELTS overall.
  const record = useCallback(async (m: CurrentMock, finished?: Partial<Record<MockSkill, number>>) => {
    // Another tab may have signed in as somebody else since the page opened.
    const { user } = await getUser()
    if (!user || user.id !== userId) throw new OtherAccount()
    const res = await fetch('/api/mock/overall', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mockId: m.id, startedAt: m.startedAt, skills: stepsOf(m), essays: m.essays,
        bands: finished, tests: { listening: m.listeningTestId, reading: m.readingTestId },
      }),
    })
    // The server has no trace of one of the grades: trying again changes nothing.
    if (res.status === 409) throw new NotCounted()
    if (!res.ok) throw new Error(`mock result ${res.status}`)
  }, [userId])

  // Persist the bands once the whole mock is finished.
  const saveResult = useCallback(() => {
    if (!mock || overall == null) return
    setSaveFailed(false)
    setSaving(true)
    record(mock, bands).catch(e => {
      // The mock stays under its owner's key; the page opens again for whoever is signed in now.
      if (e instanceof OtherAccount) window.location.reload()
      else if (e instanceof NotCounted) setNotCounted(true)
      else setSaveFailed(true)
    }).finally(() => setSaving(false))
  }, [mock, overall, bands, record])
  useEffect(() => {
    if (!allDone || overall == null || savedRef.current) return
    savedRef.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- clears the message of a previous try
    saveResult()
    track('mock_test_completed', { overall })
  }, [allDone, overall, saveResult])

  // Mistakes can be opened only here, when the whole mock is behind.
  useEffect(() => {
    if (!allDone || !userId || !mock) return
    let alive = true
    getMockAttempts({ userId, listeningTestId: mock.listeningTestId, readingTestId: mock.readingTestId, since: mock.startedAt })
      .then(found => { if (alive) setAttempts(found) })
      .catch(() => { /* the bands are still shown */ })
    return () => { alive = false }
  }, [allDone, userId, mock])

  function complete(skill: MockSkill, band: number, essays?: MockEssays) {
    const progress = { ...bands, [skill]: band }
    setBands(progress)
    track('mock_section_completed', { skill, band, step: stepIdx + 1, of: steps.length })
    // By name, not "one further": a repeated call must not skip a section.
    setStepIdx(steps.indexOf(skill) + 1)
    if (mock && userId) {
      // Persist into the mock record so a refresh resumes with the right bands.
      const next = { ...mock, progress, essays: essays ?? mock.essays }
      setMock(next)
      saveCurrentMock(userId, next)
      // Counted now, in case the mock is never finished. A failure is made up for at the end.
      if (essays) record(next).catch(() => {})
    }
  }

  // Kept stable: the interview asks for its grade from an effect.
  const completeRef = useRef(complete)
  useEffect(() => { completeRef.current = complete })
  const completeSpeaking = useCallback((band: number) => completeRef.current('speaking', band), [])

  function finish() {
    if (mock) clearSections(mock.id)
    if (userId) clearCurrentMock(userId)
    router.push('/dashboard')
  }

  if (state === 'error') return <div style={{ margin: 'auto', padding: 24 }}><LoadError onRetry={() => { setState('wait'); load().catch(() => setState('error')) }} /></div>
  if (state === 'wait') return null

  if (!mock) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <p style={{ fontSize: 15, color: 'var(--text-2)' }}>{t('mock.noMock')}</p>
        <Link href="/mock-tests" style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>← {t('mock.buildMock')}</Link>
      </div>
    )
  }

  // ── Final summary — overall band only after every section ────────────────────
  if (allDone) {
    return (
      <div style={{ padding: '32px 24px 80px', maxWidth: 620, margin: '0 auto' }}>
        {/* Overall band hero */}
        <div className="card" style={{
          textAlign: 'center', padding: 'clamp(24px, 6vw, 36px)', marginBottom: 16,
          background: 'var(--accent-soft)', borderColor: 'var(--accent)',
        }}>
          <span className="ink" style={{ display: 'block', width: 104, margin: '0 auto 14px' }}><Grad /></span>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--accent)' }}>
            {t('mock.overallBand')}
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontStyle: 'normal', fontSize: 'clamp(56px, 16vw, 84px)', lineHeight: 1, color: 'var(--accent)', fontWeight: 600, margin: '8px 0 4px' }}>
            {overall != null ? overall.toFixed(1) : '—'}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-2)' }}>/ 9.0</div>
          {(steps.includes('writing') || steps.includes('speaking')) && <AiScoreNote mock style={{ marginTop: 14 }} />}
        </div>

        {/* Per-skill tiles (label + band stacked — never collide) */}
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)', gap: 12 }}>
          {steps.map(s => (
            <div key={s} className="card" style={{ padding: '16px 18px' }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-3)', marginBottom: 8 }}>
                {t('dashboard.' + s)}
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontStyle: 'normal', fontSize: 32, fontWeight: 700, lineHeight: 1, color: 'var(--accent)' }}>
                {bands[s] != null ? bands[s]!.toFixed(1) : '—'}
              </div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 16 }}>
          {(['listening', 'reading'] as const).map(s => attempts[s] && (
            <AttemptMistakes key={s} skill={s} label={t('dashboard.' + s)} attemptId={attempts[s].id} testId={(s === 'listening' ? mock.listeningTestId : mock.readingTestId)!} />
          ))}
        </div>

        {notCounted && <p role="status" style={{ margin: '0 0 12px', fontSize: 14, lineHeight: 1.6, textAlign: 'center', color: 'var(--text-2)' }}>{t('mock.notCounted')}</p>}
        {saveFailed ? (
          <div role="alert" className="card" style={{ padding: 18, textAlign: 'center' }}>
            <p style={{ margin: '0 0 12px', fontSize: 14.5, lineHeight: 1.6, color: 'var(--text)' }}>{t('mock.notSaved')}</p>
            <button type="button" className="btn btn-primary" onClick={() => { document.querySelector('main')?.focus(); saveResult() }}>{t('common.reload')}</button>
          </div>
        ) : <button onClick={finish} disabled={saving} style={{
          marginTop: 4, opacity: saving ? 0.6 : 1, width: '100%', padding: '14px', borderRadius: 'var(--radius-btn)', fontSize: 14, fontWeight: 700,
          background: 'var(--accent)', color: 'var(--accent-fg)', border: 'none', cursor: saving ? 'wait' : 'pointer',
        }}>
          {t('mock.finishClear')}
        </button>}
      </div>
    )
  }

  // ── Active section — rendered inline; no navigation out of the mock ───────────
  const current = steps[stepIdx]
  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div style={{
        flexShrink: 0, padding: '10px 20px', borderBottom: '1px solid var(--border)',
        background: 'var(--bg-elev)', display: 'flex', alignItems: 'center', gap: 12,
      }}>
        {!isMobile && (
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-3)' }}>
            {t('mock.yourMock')}
          </span>
        )}
        <div style={{ display: 'flex', gap: 5 }}>
          {steps.map((s, i) => (
            <span key={s} title={t('dashboard.' + s)} style={{
              width: i === stepIdx ? 22 : 8, height: 8, borderRadius: 999,
              background: i < stepIdx ? 'var(--accent)' : i === stepIdx ? 'var(--accent)' : 'var(--border-strong)',
              opacity: i === stepIdx ? 1 : i < stepIdx ? 0.6 : 1, transition: 'all .3s',
            }} />
          ))}
        </div>
        <span style={{ marginLeft: 'auto', fontSize: 13, fontWeight: 600, color: 'var(--text-2)', whiteSpace: 'nowrap' }}>
          {t('dashboard.' + current)} · {stepIdx + 1}/{steps.length}
        </span>
        <button type="button" onClick={() => setLeaving(true)} style={{
          minHeight: 34, padding: '0 14px', borderRadius: 8, border: '1px solid var(--border-strong)', background: 'transparent',
          color: 'var(--text)', fontSize: 13, fontWeight: 600, cursor: 'pointer',
        }}>{t('mockExam.exit')}</button>
      </div>
      {leaving && <ExitDialog onStay={() => setLeaving(false)} onLeave={() => router.push('/mock-tests')} />}

      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {current === 'listening' && <ListeningExam testId={mock.listeningTestId!} mockId={mock.id} onComplete={b => complete('listening', b)} />}
        {current === 'reading'   && <ReadingExam   testId={mock.readingTestId!}   mockId={mock.id} onComplete={b => complete('reading', b)} />}
        {current === 'writing'   && <MockWriting   testId={mock.writingTestId!}   mockId={mock.id} onComplete={(b, essays) => complete('writing', b, essays)} />}
        {current === 'speaking'  && <MockSpeaking mockId={mock.id} onComplete={completeSpeaking} />}
      </div>
    </div>
  )
}

function ExitDialog({ onStay, onLeave }: { onStay: () => void; onLeave: () => void }) {
  const { t } = useLanguage()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  const button = { flex: 1, minHeight: 44, borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: 'pointer' } as const
  return (
    <dialog ref={ref} onClose={onStay} aria-labelledby="mock-exit-title" className="mock-exit" style={{
      margin: 'auto', width: 'min(420px, calc(100vw - 32px))', padding: 24, border: '1px solid var(--border-strong)', borderRadius: 16,
      background: 'var(--bg-elev)', color: 'var(--text)', boxShadow: 'var(--shadow-lg)',
    }}>
      <h2 id="mock-exit-title" style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 700 }}>{t('mockExam.exitTitle')}</h2>
      <p style={{ margin: '0 0 20px', fontSize: 14.5, lineHeight: 1.6, color: 'var(--text-2)' }}>{t('mockExam.exitText')}</p>
      <div style={{ display: 'flex', gap: 10 }}>
        <button type="button" onClick={onLeave} style={{ ...button, border: '1px solid var(--border-strong)', background: 'transparent', color: 'var(--text)' }}>{t('mockExam.exit')}</button>
        <button type="button" autoFocus onClick={onStay} style={{ ...button, border: 'none', background: 'var(--accent)', color: 'var(--accent-fg)' }}>{t('mockExam.stay')}</button>
      </div>
      <style>{`.mock-exit::backdrop { background: rgba(0, 0, 0, 0.55); }`}</style>
    </dialog>
  )
}
