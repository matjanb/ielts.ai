'use client'

import { useEffect, useRef, useState } from 'react'
import { Highlighter, StickyNote, Trash2 } from 'lucide-react'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { PassageText } from '@/components/test/PassageText'
import type { Mark } from '@/lib/utils/passage'

interface Tool { x: number; y: number; pick?: Omit<Mark, 'id'>[]; editId?: string }

/** The selected text as line + character positions, one entry per paragraph. */
function selectedPieces(root: HTMLElement): { pieces: Omit<Mark, 'id'>[]; rect: DOMRect } | null {
  const selection = window.getSelection()
  if (!selection?.rangeCount || selection.isCollapsed) return null
  const range = selection.getRangeAt(0)
  if (!root.contains(range.commonAncestorContainer)) return null
  const pieces: Omit<Mark, 'id'>[] = []
  for (const line of root.querySelectorAll<HTMLElement>('[data-line]')) {
    if (!range.intersectsNode(line)) continue
    const upTo = (node: Node, offset: number) => {
      const r = document.createRange()
      r.selectNodeContents(line)
      r.setEnd(node, offset)
      return r.toString().length
    }
    const start = line.contains(range.startContainer) ? upTo(range.startContainer, range.startOffset) : 0
    const end = line.contains(range.endContainer) ? upTo(range.endContainer, range.endOffset) : line.textContent!.length
    if (end > start) pieces.push({ line: Number(line.dataset.line), start, end })
  }
  return pieces.length ? { pieces, rect: range.getBoundingClientRect() } : null
}

/** Select text to highlight it or attach a note; click a highlight to edit or clear it. */
export function AnnotatedPassage({ text, marks, onChange }: { text: string; marks: Mark[]; onChange: (marks: Mark[]) => void }) {
  const { t } = useLanguage()
  const rootRef = useRef<HTMLDivElement>(null)
  const toolRef = useRef<HTMLDivElement>(null)
  const [tool, setTool] = useState<Tool | null>(null)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    // selectionchange also covers the handles on a phone; wait until the hand stops.
    const onSelect = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        if (toolRef.current?.contains(document.activeElement)) return
        const found = rootRef.current && selectedPieces(rootRef.current)
        setTool(old => found ? { x: found.rect.left + found.rect.width / 2, y: found.rect.bottom, pick: found.pieces } : old?.editId ? old : null)
      }, 250)
    }
    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement
      if (!toolRef.current?.contains(target) && !target.closest('[data-mark]')) setTool(old => old?.editId ? null : old)
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setTool(null) }
    // An open note stays: on a phone the keyboard itself scrolls the page.
    const onScroll = () => setTool(old => old?.editId ? old : null)
    document.addEventListener('selectionchange', onSelect)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    document.addEventListener('scroll', onScroll, true)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('selectionchange', onSelect)
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('scroll', onScroll, true)
    }
  }, [])

  function add(withNote: boolean) {
    if (!tool?.pick) return
    const id = `${Date.now()}`
    onChange([...marks, ...tool.pick.map(p => ({ ...p, id }))])
    window.getSelection()?.removeAllRanges()
    setTool(withNote ? { x: tool.x, y: tool.y, editId: id } : null)
  }

  const editing = tool?.editId ? marks.find(m => m.id === tool.editId) : undefined
  const button: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 38, padding: '0 12px', border: 'none', borderRadius: 6, background: 'transparent', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }

  return (
    <div ref={rootRef}>
      <PassageText text={text} marks={marks} onMarkClick={(mark, el) => {
        const rect = el.getBoundingClientRect()
        setTool({ x: rect.left + rect.width / 2, y: rect.bottom, editId: mark.id })
      }} />
      {tool && (tool.pick || editing) && (
        <div ref={toolRef} role="toolbar" style={{
          position: 'fixed', zIndex: 70, top: Math.min(tool.y + 8, window.innerHeight - (editing ? 190 : 60)),
          left: Math.min(Math.max(tool.x, 130), window.innerWidth - 130), transform: 'translateX(-50%)',
          background: 'var(--exam-bar)', color: '#fff', borderRadius: 10, padding: 4, boxShadow: 'var(--shadow-lg)',
        }}>
          {tool.pick ? (
            <div style={{ display: 'flex' }}>
              <button type="button" style={button} onPointerDown={e => e.preventDefault()} onClick={() => add(false)}><Highlighter size={14} /> {t('mockExam.highlight')}</button>
              <button type="button" style={button} onPointerDown={e => e.preventDefault()} onClick={() => add(true)}><StickyNote size={14} /> {t('mockExam.note')}</button>
            </div>
          ) : editing && (
            <div style={{ width: 240, padding: 6, display: 'grid', gap: 4 }}>
              <textarea autoFocus rows={4} value={editing.note ?? ''} placeholder={t('mockExam.notePlaceholder')} aria-label={t('mockExam.note')}
                onChange={e => onChange(marks.map(m => m.id === editing.id ? { ...m, note: e.target.value } : m))}
                style={{ width: '100%', resize: 'none', padding: 8, borderRadius: 6, border: 'none', fontSize: 16, lineHeight: 1.4, background: '#fff', color: '#111' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <button type="button" style={button} onClick={() => { onChange(marks.filter(m => m.id !== editing.id)); setTool(null) }}><Trash2 size={14} /> {t('mockExam.clear')}</button>
                <button type="button" style={button} onClick={() => setTool(null)}>{t('mockExam.done')}</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
