'use client'
// src/presentation/components/admin/yearbook-member-editor.tsx
// 연말 일지 관리자 편집 = 멤버가 받을 "종이 다이어리" 미리보기.
// 모바일 우선: 입력 16px(iOS 확대 방지), 탭 영역 ≥44px, 편지 저장 바는 하단 고정 + safe-area.
// 편지 입력은 LetterEditor 로 분리 → 타이핑 시 월 카드가 다시 그려지지 않음.
import { memo, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { resolveMonthPhoto } from '@/domain/yearbook/month-quote'
import {
  LETTER_MAX_LEN, QUOTE_INPUT_MAX_LEN,
  type AdminDetail, type AdminMonth, type MemberRef, type ResolvedQuote,
} from '@/domain/yearbook/types'
import { letterSheetStyle, monthCountLabel, monthSpanLabel, paper, pen, polaroidStyle, ruledLines, serif } from '@/presentation/components/yearbook/paper-theme'
import { YEARBOOK_MONTHS } from '@/domain/yearbook/open-date'
import { formatDay, shortDay } from '@/presentation/components/yearbook/format'
import { errorOf, failMessage, fetchDetail, isLetter } from './yearbook-admin-types'

type Props = { year: number; memberId: string }

type MonthOp =
  | { op: 'setQuote'; month: number; runLogId: string | null; quote: string }
  | { op: 'resetQuote'; month: number }
  | { op: 'setPhoto'; month: number; runLogId: string }
  | { op: 'resetPhoto'; month: number }

async function postYearbook(payload: Record<string, unknown>): Promise<unknown> {
  const res = await fetch('/api/admin/yearbook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const body: unknown = await res.json()
  if (!res.ok) throw new Error(errorOf(body))
  return body
}

/** 서버 저장 성공 후 해당 달만 갱신 — 전체 재조회 없음. */
function applyMonthOp(month: AdminMonth, op: MonthOp): AdminMonth {
  switch (op.op) {
    case 'setQuote': {
      const quote: ResolvedQuote = { source: 'manual', runLogId: op.runLogId, quote: op.quote }
      return { ...month, quote }
    }
    case 'resetQuote':
      return { ...month, quote: month.autoQuote ? { source: 'auto', ...month.autoQuote } : { source: 'none' } }
    case 'setPhoto':
      return { ...month, manualPhotoRunLogId: op.runLogId }
    case 'resetPhoto':
      return { ...month, manualPhotoRunLogId: null }
  }
}

function formatTime(iso: string): string {
  const d = new Date(iso)
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function YearbookMemberEditor({ year, memberId }: Props) {
  const [detail, setDetail] = useState<AdminDetail | null>(null)
  const [status, setStatus] = useState('')

  useEffect(() => {
    let alive = true
    ;(async () => {
      const r = await fetchDetail(year, memberId)
      if (!alive) return
      if (r.ok) setDetail(r.data)
      else setStatus(`에러: ${r.error}`)
    })()
    return () => { alive = false }
  }, [year, memberId])

  const changeMonth = useCallback(async (op: MonthOp) => {
    setStatus('')
    try {
      await postYearbook({ memberId, year, ...op })
      setDetail(d => d && {
        ...d,
        months: d.months.map(m => (m.month === op.month ? applyMonthOp(m, op) : m)),
      })
    } catch (err) {
      setStatus(failMessage(err))
    }
  }, [memberId, year])

  const name = detail?.member?.name ?? '멤버'

  return (
    <main
      className="mx-auto max-w-xl pb-[calc(6rem+env(safe-area-inset-bottom))]"
      style={{ background: paper.bg, color: paper.ink, minHeight: '100dvh' }}
    >
      <header
        className="sticky top-0 z-10 flex items-center gap-2 px-2 py-2 backdrop-blur"
        style={{ background: 'rgba(246,240,228,0.92)', borderBottom: `1px solid ${paper.line}` }}
      >
        <Link href="/admin/yearbook" className="flex min-h-11 min-w-11 items-center justify-center text-xl" aria-label="목록으로">‹</Link>
        <h1 className="flex-1 truncate text-base font-semibold">{name} · {year} 일지</h1>
        {detail && detail.nav.index >= 0 && (
          <span className="pr-2 text-xs" style={{ color: paper.faint }}>{detail.nav.index + 1}/{detail.nav.total}</span>
        )}
      </header>

      {status && <p role="alert" className="mx-4 mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{status}</p>}
      {!detail && !status && <p className="p-4 text-sm" style={{ color: paper.faint }}>불러오는 중…</p>}

      {detail && (
        <>
          <section className="px-7 pb-10 pt-12" style={{ borderBottom: `1px dashed ${paper.line}` }}>
            <p className={`${pen.className} m-0 text-[26px]`} style={{ color: paper.accent }}>나의 1년, 달리기로 쓴 일기</p>
            <p className={`${serif.className} m-0 mt-2 text-[34px] font-bold leading-tight`}>{year}<br />{name}의 러닝 일지</p>
            <p className="m-0 mt-3 text-sm" style={{ color: paper.sub }}>{monthSpanLabel(YEARBOOK_MONTHS)} · {detail.summary.totalRuns}편의 기록</p>
            {detail.summary.firstLine && (
              <p className={`${serif.className} m-0 mt-5 text-[15px] leading-relaxed`} style={{ color: paper.sub }}>
                첫 기록 {detail.summary.firstDate && shortDay(detail.summary.firstDate)} — “{detail.summary.firstLine}”
              </p>
            )}
          </section>

          <LetterEditor
            key={memberId}
            memberId={memberId}
            year={year}
            name={name}
            initial={detail.letter}
            onError={setStatus}
          />

          <p className={`${pen.className} mx-6 mt-12 text-[24px]`} style={{ color: paper.accent }}>{monthCountLabel(YEARBOOK_MONTHS)}의 이야기</p>
          <p className="mx-6 mt-1 text-xs" style={{ color: paper.faint }}>
            사진과 한 문장은 자동으로 골라져 있어요. 바꾸고 싶은 달만 고르세요.
          </p>
          <div className="mt-4 space-y-6 px-4">
            {detail.months.map(m => (
              <MonthCard key={m.month} month={m} onChange={changeMonth} />
            ))}
          </div>

          <nav className="mt-10 flex gap-2 px-4">
            <MemberNavLink member={detail.nav.prev} label={n => `‹ 이전 · ${n}`} />
            <MemberNavLink member={detail.nav.next} label={n => `다음 · ${n} ›`} />
          </nav>
        </>
      )}
    </main>
  )
}

function MemberNavLink({ member, label }: { member: MemberRef | null; label: (name: string) => string }) {
  if (!member) return null
  return (
    <Link
      href={`/admin/yearbook/${member.memberId}`}
      className="flex min-h-12 flex-1 items-center justify-center rounded-xl text-sm"
      style={{ border: `1px solid ${paper.line}`, background: paper.sheet }}
    >
      {label(member.name)}
    </Link>
  )
}

type LetterProps = {
  memberId: string
  year: number
  name: string
  initial: { body: string; updatedAt: string } | null
  onError: (msg: string) => void
}

function LetterEditor({ memberId, year, name, initial, onError }: LetterProps) {
  const [draft, setDraft] = useState(initial?.body ?? '')
  const [saved, setSaved] = useState({ body: initial?.body ?? '', updatedAt: initial?.updatedAt ?? null })
  const [saving, setSaving] = useState(false)
  const dirty = draft !== saved.body

  // 저장 안 한 편지를 두고 떠나려 할 때 경고
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  async function save() {
    setSaving(true)
    onError('')
    try {
      const body = await postYearbook({ op: 'setLetter', memberId, year, body: draft })
      const letter = typeof body === 'object' && body !== null && 'letter' in body ? body.letter : null
      if (isLetter(letter)) setSaved({ body: letter.body, updatedAt: letter.updatedAt })
    } catch (err) {
      onError(failMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <section className="mx-4 mt-8 px-5 pb-5 pt-6" style={letterSheetStyle}>
        <label htmlFor="yearbook-letter" className={`${pen.className} block text-[28px]`} style={{ color: paper.accent }}>
          {name}에게
        </label>
        <textarea
          id="yearbook-letter"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          placeholder="한 해 동안 고마웠던 마음을 적어주세요"
          maxLength={LETTER_MAX_LEN}
          className={`${pen.className} mt-2 min-h-[40vh] w-full resize-y bg-transparent text-[23px] leading-[32px] focus:outline-none`}
          style={{
            color: paper.ink,
            backgroundImage: ruledLines,
          }}
        />
        <p className="m-0 mt-2 text-right text-xs" style={{ color: paper.faint }}>운영자가 보내는 편지 · 멤버에게 이 모습으로 보여요</p>
      </section>

      <div
        className="fixed inset-x-0 bottom-0 z-20 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur"
        style={{ background: 'rgba(246,240,228,0.95)', borderTop: `1px solid ${paper.line}` }}
      >
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <span className="flex-1 text-xs" style={{ color: paper.faint }}>
            {dirty ? <span className="font-medium text-amber-700">저장 안 됨</span>
              : saved.updatedAt ? `저장됨 ${formatTime(saved.updatedAt)}` : '아직 편지 없음'}
            <span className="ml-2">{draft.length}자</span>
          </span>
          <button
            type="button"
            onClick={save}
            disabled={!dirty || saving}
            className="min-h-12 rounded-xl px-5 text-base font-medium text-white disabled:opacity-40"
            style={{ background: paper.accent }}
          >
            {saving ? '저장 중…' : '편지 저장'}
          </button>
        </div>
      </div>
    </>
  )
}

const MonthCard = memo(function MonthCard({ month, onChange }: { month: AdminMonth; onChange: (op: MonthOp) => void }) {
  const [open, setOpen] = useState(false)
  const [custom, setCustom] = useState('')
  const { quote } = month
  const labelId = `yb-month-${month.month}`
  const photo = resolveMonthPhoto(month.runs, month.manualPhotoRunLogId, quote.source === 'none' ? null : quote.runLogId)
  const photoRun = photo.source === 'none' ? undefined : month.runs.find(r => r.id === photo.runLogId)
  const pill = 'min-h-11 rounded-full px-4 text-sm'
  const pillStyle = { border: `1px solid ${paper.line}`, background: paper.sheet, color: paper.sub }

  return (
    <section role="region" aria-labelledby={labelId} className="pb-6" style={{ borderBottom: `1px dashed ${paper.line}` }}>
      <div className="flex flex-col items-center gap-4 pt-2">
        <h3 id={labelId} className={`${serif.className} m-0 text-[44px] font-bold`} style={{ color: paper.accent }}>
          {month.month}월
        </h3>

        <div className="w-[260px] bg-white px-3 pb-10 pt-3" style={polaroidStyle(-2)}>
          {photo.source === 'none' ? (
            <div className="flex aspect-square w-full items-center justify-center text-sm" style={{ background: paper.photoBg, color: paper.faint }}>
              사진 없음
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo.url} alt={`${month.month}월 표지 사진`} loading="lazy" decoding="async" className="aspect-square w-full object-cover" />
          )}
          <p className={`${pen.className} m-0 mt-3 text-center text-[21px]`} style={{ color: paper.sub }}>
            {photoRun ? shortDay(photoRun.date) : `${month.month}월`}
          </p>
        </div>

        {quote.source === 'none'
          ? <p className="m-0 mt-2 text-sm" style={{ color: paper.faint }}>기록 없음 · 쉬어간 달</p>
          : <blockquote className={`${serif.className} m-0 mt-2 px-4 text-center text-[19px] leading-relaxed`}>“{quote.quote}”</blockquote>}

        <p className="m-0 text-xs" style={{ color: paper.faint }}>
          한 문장 {quote.source === 'manual' ? '직접' : quote.source === 'auto' ? '자동' : '-'}
          {' · '}사진 {photo.source === 'manual' ? '직접' : photo.source === 'auto' ? '자동' : '-'}
          {' · '}일지 {month.runs.length}편
        </p>

        <div className="flex flex-wrap justify-center gap-2">
          {month.runs.length > 0 && (
            <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open} className={pill} style={pillStyle}>
              {open ? '접기' : `일지 보기 (${month.runs.length})`}
            </button>
          )}
          {quote.source === 'manual' && (
            <button type="button" onClick={() => onChange({ op: 'resetQuote', month: month.month })} className={pill} style={pillStyle}>
              자동으로 되돌리기
            </button>
          )}
          {photo.source === 'manual' && (
            <button type="button" onClick={() => onChange({ op: 'resetPhoto', month: month.month })} className={pill} style={pillStyle}>
              사진 자동으로
            </button>
          )}
        </div>
      </div>

      {open && (
        <div className="mt-5 space-y-4">
          <form
            className="flex gap-2"
            onSubmit={e => {
              e.preventDefault()
              const q = custom.trim()
              if (q) { onChange({ op: 'setQuote', month: month.month, runLogId: null, quote: q }); setCustom('') }
            }}
          >
            <input
              value={custom}
              onChange={e => setCustom(e.target.value)}
              placeholder="한 문장 직접 쓰기"
              maxLength={QUOTE_INPUT_MAX_LEN}
              className="min-h-11 flex-1 rounded-lg px-3 text-base"
              style={{ border: `1px solid ${paper.line}`, background: paper.sheet }}
            />
            <button type="submit" className="min-h-11 rounded-lg px-4 text-sm text-white" style={{ background: paper.accent }}>적용</button>
          </form>
          <p className="m-0 text-xs" style={{ color: paper.faint }}>사진을 누르면 표지 사진, 문장을 누르면 이 달의 한 문장이 돼요</p>

          {month.runs.map(r => {
            const isCover = photo.source !== 'none' && photo.runLogId === r.id
            return (
              <article
                key={r.id}
                className="space-y-3 rounded px-4 pb-4 pt-4"
                style={{ background: paper.sheet, border: `1px solid ${paper.line}` }}
              >
                <div className="flex items-baseline justify-between">
                  <p className={`${pen.className} m-0 text-[22px]`} style={{ color: paper.accent }}>{formatDay(r.date)}</p>
                  {r.likeCount > 0 && <p className="m-0 text-xs" style={{ color: paper.faint }}>♥ {r.likeCount}</p>}
                </div>
                <div className="flex items-start gap-3">
                  {r.photoUrl && (
                    <button
                      type="button"
                      aria-label={`${shortDay(r.date)} 사진을 표지로`}
                      aria-pressed={isCover}
                      onClick={() => onChange({ op: 'setPhoto', month: month.month, runLogId: r.id })}
                      className="relative h-24 w-24 shrink-0 bg-white p-1"
                      style={{
                        transform: 'rotate(2deg)',
                        boxShadow: '0 3px 8px rgba(60,40,20,0.15)',
                        outline: isCover ? `3px solid ${paper.accent}` : 'none',
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={r.photoUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                      {isCover && (
                        <span className="absolute -right-2 -top-2 rounded-full px-2 py-0.5 text-[11px] text-white" style={{ background: paper.accent }}>표지</span>
                      )}
                    </button>
                  )}
                  <p className={`${serif.className} m-0 text-[16px] font-bold`}>{r.title}</p>
                </div>
                <div className="space-y-1">
                  {r.candidates.map((c, i) => {
                    const picked = quote.source !== 'none' && quote.runLogId === r.id && quote.quote === c.quote
                    return (
                      <button
                        key={i}
                        type="button"
                        aria-pressed={picked}
                        onClick={() => onChange({ op: 'setQuote', month: month.month, runLogId: r.id, quote: c.quote })}
                        className="block w-full rounded-md px-2 py-2 text-left text-[15px] leading-relaxed"
                        style={picked ? { background: paper.accent, color: '#fff' } : { background: 'transparent' }}
                      >
                        {c.text}
                      </button>
                    )
                  })}
                  {r.candidates.length === 0 && <p className="m-0 text-xs" style={{ color: paper.faint }}>남긴 글 없음</p>}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
})
