'use client'
// src/presentation/components/admin/yearbook-member-list.tsx
// 모바일 우선: 한 줄 전체가 탭 영역(min-h 56px), 상단 진행 현황 sticky.
import { useEffect, useState } from 'react'
import Link from 'next/link'
import type { YearbookProgress } from '@/domain/yearbook/types'
import { monthCountLabel, paper, pen } from '@/presentation/components/yearbook/paper-theme'
import { YEARBOOK_MONTHS } from '@/domain/yearbook/open-date'
import { fetchProgress } from './yearbook-admin-types'

export function YearbookMemberList({ year }: { year: number }) {
  const [members, setMembers] = useState<YearbookProgress[] | null>(null)
  const [error, setError] = useState('')
  const [onlyTodo, setOnlyTodo] = useState(false)

  useEffect(() => {
    let alive = true
    ;(async () => {
      const r = await fetchProgress(year)
      if (!alive) return
      if (r.ok) setMembers(r.data)
      else setError(r.error)
    })()
    return () => { alive = false }
  }, [year])

  if (error) return <p className="p-4 text-sm text-red-600">에러: {error}</p>
  if (!members) return <p className="p-4 text-sm text-neutral-500">불러오는 중…</p>

  const done = members.filter(m => m.hasLetter).length
  const shown = onlyTodo ? members.filter(m => !m.hasLetter) : members

  return (
    <main className="mx-auto max-w-xl pb-[env(safe-area-inset-bottom)]" style={{ background: paper.bg, color: paper.ink, minHeight: '100dvh' }}>
      <header className="sticky top-0 z-10 px-4 pb-3 pt-4 backdrop-blur" style={{ background: 'rgba(246,240,228,0.94)', borderBottom: `1px solid ${paper.line}` }}>
        <p className={`${pen.className} m-0 text-[22px]`} style={{ color: paper.accent }}>{monthCountLabel(YEARBOOK_MONTHS)}의 이야기에 붙이는 편지</p>
        <h1 className="m-0 text-lg font-semibold">{year} 연말 일지</h1>
        <div className="mt-2 flex items-center gap-3">
          <span className="text-sm font-medium">{`편지 ${done} / ${members.length}`}</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full" style={{ background: paper.rule }}>
            <div
              className="h-full rounded-full transition-all"
              style={{ background: paper.accent, width: `${members.length ? (done / members.length) * 100 : 0}%` }}
            />
          </div>
        </div>
        <button
          type="button"
          aria-pressed={onlyTodo}
          onClick={() => setOnlyTodo(v => !v)}
          className="mt-3 min-h-11 rounded-full border px-4 text-sm"
          style={onlyTodo ? { background: paper.accent, borderColor: paper.accent, color: '#fff' } : { background: paper.sheet, borderColor: paper.line, color: paper.sub }}
        >
          미작성만 보기
        </button>
      </header>

      <ul className="m-0 list-none p-0">
        {shown.map(m => (
          <li key={m.memberId}>
            <Link
              href={`/admin/yearbook/${m.memberId}`}
              className="flex min-h-14 items-center gap-3 px-4 py-3"
              style={{ borderBottom: `1px dashed ${paper.line}` }}
            >
              <span aria-hidden className="text-lg">{m.hasLetter ? '✉️' : '○'}</span>
              <span className="flex-1 text-base">{m.name}</span>
              <span className="text-xs" style={{ color: paper.faint }}>
                일지 {m.runCount}
                {m.manualQuoteCount > 0 ? ` · 한 문장 ${m.manualQuoteCount}` : ''}
              </span>
              <span aria-hidden style={{ color: paper.line }}>›</span>
            </Link>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="p-6 text-center text-sm" style={{ color: paper.faint }}>모두 작성했어요 🎉</p>}
    </main>
  )
}
