'use client'
// src/presentation/components/yearbook/reflection-section.tsx
// 일지의 마지막 장 — 1년을 넘겨본 뒤 멤버가 직접 남기는 회고 + 운영자(개발자)에게 한마디.
// 쓴 회고는 일지의 마지막 장으로 남고 PDF 에도 인쇄됨. 작성 폼은 인쇄하지 않음.
import { useEffect, useState } from 'react'
import type { ShareBase } from '@/domain/yearbook/share-summary'
import { YearbookShare } from './yearbook-share'
import {
  ANSWER_MAX_LEN, NOTE_MAX_LEN, REFLECTION_QUESTIONS, validateReflection,
  type Reflection, type ReflectionValidation,
} from '@/domain/yearbook/reflection'
import { isRecord } from '@/lib/utils'
import { letterSheetStyle, paper, pen, ruledLines, serif } from './paper-theme'

/** share: 본인 일지일 때만 (관리자 미리보기는 null) — 저장한 회고가 바로 카드에 반영되도록 여기서 렌더 */
type Props = { name: string; year: number; initial: Reflection | null; canWrite: boolean; share?: ShareBase | null }

type Draft = { answers: Record<string, string>; note: string }

type ErrorCode = Extract<ReflectionValidation, { ok: false }>['error'] | 'CLOSED'

const ERROR_TEXT: Partial<Record<ErrorCode, string>> = {
  CLOSED: '지금은 회고를 남길 수 있는 기간이 아니에요.',
  EMPTY: '한 가지 이상 적어주세요.',
  TOO_LONG: '글이 너무 길어요. 조금만 줄여주세요.',
}
const FALLBACK_ERROR = '저장하지 못했어요. 잠시 후 다시 시도해주세요.'

function toDraft(r: Reflection | null): Draft {
  const answers: Record<string, string> = {}
  for (const q of REFLECTION_QUESTIONS) answers[q.id] = r?.answers[q.id] ?? ''
  return { answers, note: r?.noteToAdmin ?? '' }
}

async function save(d: Draft): Promise<{ ok: true; value: Reflection } | { ok: false; message: string }> {
  try {
    const res = await fetch('/api/yearbook/reflection', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers: d.answers, noteToAdmin: d.note }),
    })
    const body: unknown = await res.json().catch(() => null)
    if (res.ok && isRecord(body)) {
      const v = validateReflection(body.reflection)
      if (v.ok) return { ok: true, value: v.value }
    }
    const code = isRecord(body) ? body.error : null
    const message = Object.entries(ERROR_TEXT).find(([k]) => k === code)?.[1]
    return { ok: false, message: message ?? FALLBACK_ERROR }
  } catch {
    return { ok: false, message: FALLBACK_ERROR }
  }
}

export function ReflectionSection({ name, year, initial, canWrite, share = null }: Props) {
  const [saved, setSaved] = useState<Reflection | null>(initial)
  const [editing, setEditing] = useState(initial === null && canWrite)
  // 회고를 쓰기 전에도 숫자만으로 공유 가능. 저장하면 바로 카드에 반영.
  const shareSection = share ? <YearbookShare base={share} reflection={saved} /> : null

  if (saved && !editing) {
    return (
      <>
        <ReflectionPage year={year} reflection={saved} onEdit={canWrite ? () => setEditing(true) : null} />
        {shareSection}
      </>
    )
  }
  if (!canWrite) {
    return (
      <section aria-labelledby="yb-reflection" className="yb-page px-8 py-14 text-center">
        <h2 id="yb-reflection" className={`${pen.className} m-0 text-[28px] font-normal`} style={{ color: paper.accent }}>나의 {year} 회고</h2>
        <p className="m-0 mt-3 text-sm" style={{ color: paper.sub }}>{name}님은 아직 회고를 남기지 않았어요.</p>
      </section>
    )
  }
  return (
    <>
      <ReflectionForm
        name={name}
        initial={saved}
        onSaved={r => { setSaved(r); setEditing(false) }}
        onCancel={saved ? () => setEditing(false) : null}
      />
      {shareSection}
    </>
  )
}

function ReflectionForm({ name, initial, onSaved, onCancel }: {
  name: string
  initial: Reflection | null
  onSaved: (r: Reflection) => void
  onCancel: (() => void) | null
}) {
  const [baseline] = useState<Draft>(() => toDraft(initial))
  const [draft, setDraft] = useState<Draft>(baseline)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const empty = Object.values(draft.answers).every(a => !a.trim()) && !draft.note.trim()
  const dirty = draft.note !== baseline.note
    || REFLECTION_QUESTIONS.some(q => draft.answers[q.id] !== baseline.answers[q.id])

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const r = await save(draft)
    setBusy(false)
    if (r.ok) onSaved(r.value)
    else setError(r.message)
  }

  return (
    <section data-no-print aria-labelledby="yb-reflection-form" className="yb-page px-5 pb-28 pt-14">
      <h2 id="yb-reflection-form" className={`${pen.className} m-0 px-1 text-[30px] font-normal`} style={{ color: paper.accent }}>
        {name}님의 1년, 이제 직접 적어볼까요?
      </h2>
      <p className="m-0 mt-2 px-1 text-sm leading-relaxed" style={{ color: paper.sub }}>
        일지를 넘겨보며 떠오른 마음을 남겨주세요. 쓴 글은 이 일지의 마지막 장이 돼요.
      </p>

      <form onSubmit={onSubmit} className="mt-6 space-y-6">
        {REFLECTION_QUESTIONS.map(q => (
          <div key={q.id} className="px-5 pb-4 pt-5" style={letterSheetStyle}>
            <label htmlFor={`yb-q-${q.id}`} className={`${serif.className} block text-[16px] font-bold leading-snug`}>{q.text}</label>
            <RuledTextarea
              id={`yb-q-${q.id}`}
              value={draft.answers[q.id] ?? ''}
              maxLength={ANSWER_MAX_LEN}
              rows={4}
              onChange={v => setDraft(d => ({ ...d, answers: { ...d.answers, [q.id]: v } }))}
            />
          </div>
        ))}

        <div className="px-5 pb-4 pt-5" style={{ ...letterSheetStyle, borderStyle: 'dashed' }}>
          <label htmlFor="yb-note" className={`${serif.className} block text-[16px] font-bold`}>
            운영자에게 한마디 <span className="text-xs font-normal" style={{ color: paper.faint }}>(선택 · 운영자에게만 전해져요)</span>
          </label>
          <RuledTextarea
            id="yb-note"
            value={draft.note}
            maxLength={NOTE_MAX_LEN}
            rows={3}
            onChange={v => setDraft(d => ({ ...d, note: v }))}
          />
          <p className="m-0 mt-1 text-right text-xs" style={{ color: paper.faint }}>{draft.note.length} / {NOTE_MAX_LEN}</p>
        </div>

        {error && <p role="alert" className="m-0 px-1 text-sm text-red-700">{error}</p>}

        <div
          className="fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-xl gap-2 px-5 pt-3"
          style={{ background: paper.bg, borderTop: `1px solid ${paper.line}`, paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
        >
          {onCancel && (
            <button type="button" onClick={onCancel} className="min-h-12 rounded-md px-4 text-[15px]" style={{ color: paper.sub, border: `1px solid ${paper.line}` }}>
              취소
            </button>
          )}
          <button
            type="submit"
            disabled={empty || busy}
            className="min-h-12 flex-1 rounded-md text-[16px] font-bold text-white disabled:opacity-40"
            style={{ background: paper.accent }}
          >
            {busy ? '남기는 중…' : '회고 남기기'}
          </button>
        </div>
      </form>
    </section>
  )
}

function RuledTextarea({ id, value, maxLength, rows, onChange }: {
  id: string
  value: string
  maxLength: number
  rows: number
  onChange: (v: string) => void
}) {
  return (
    <textarea
      id={id}
      value={value}
      maxLength={maxLength}
      rows={rows}
      onChange={e => onChange(e.target.value)}
      className={`${pen.className} mt-2 block w-full resize-y border-0 bg-transparent p-0 text-[22px] leading-[32px] outline-none`}
      style={{ backgroundImage: ruledLines, color: paper.ink }}
    />
  )
}

function ReflectionPage({ year, reflection, onEdit }: { year: number; reflection: Reflection; onEdit: (() => void) | null }) {
  const answered = REFLECTION_QUESTIONS.filter(q => reflection.answers[q.id])
  return (
    <section aria-labelledby="yb-reflection" className="yb-page px-5 py-14">
      <div className="px-6 pb-6 pt-7" style={letterSheetStyle}>
        <h2 id="yb-reflection" className={`${pen.className} m-0 text-[30px] font-normal`} style={{ color: paper.accent }}>나의 {year} 회고</h2>
        <div className="mt-4 space-y-6">
          {answered.map(q => (
            <div key={q.id}>
              <p className={`${serif.className} m-0 text-[14px]`} style={{ color: paper.sub }}>{q.text}</p>
              <p className={`${pen.className} m-0 mt-1 whitespace-pre-line text-[23px] leading-[32px]`} style={{ backgroundImage: ruledLines }}>
                {reflection.answers[q.id]}
              </p>
            </div>
          ))}
        </div>
        {reflection.noteToAdmin && (
          <div className="mt-6 pt-4" style={{ borderTop: `1px dashed ${paper.line}` }}>
            <p className={`${serif.className} m-0 text-[13px]`} style={{ color: paper.faint }}>운영자에게 보낸 한마디</p>
            <p className={`${pen.className} m-0 mt-1 whitespace-pre-line text-[21px] leading-[30px]`} style={{ color: paper.sub }}>{reflection.noteToAdmin}</p>
          </div>
        )}
        {onEdit && (
          <div data-no-print className="mt-6 text-right">
            <button type="button" onClick={onEdit} className="min-h-11 rounded-md px-4 text-sm" style={{ color: paper.accent, border: `1px solid ${paper.line}` }}>
              수정
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
