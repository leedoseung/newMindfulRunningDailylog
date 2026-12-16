// src/presentation/components/admin/yearbook-notes.tsx
// 관리자 "받은 한마디" — 멤버가 일지 마지막 장에서 운영자에게 남긴 말을 모아 봄. 모바일 우선.
import Link from 'next/link'
import type { YearbookProgress } from '@/domain/yearbook/reflection'
import { letterSheetStyle, paper, paperBgTranslucent, pen, serif } from '@/presentation/components/yearbook/paper-theme'
import { shortDay } from '@/presentation/components/yearbook/format'
import { kstDateOf } from '@/lib/kst'

type Props = { year: number; members: YearbookProgress[] }

export function YearbookNotes({ year, members }: Props) {
  const reflected = members.filter(m => m.reflectedAt !== null)
  const notes = reflected
    .filter(m => m.noteToAdmin)
    .sort((a, b) => (b.reflectedAt ?? '').localeCompare(a.reflectedAt ?? ''))
  const silent = reflected.filter(m => !m.noteToAdmin)
  const preview = (id: string) => `/yearbook/${year}?preview=${encodeURIComponent(id)}`

  return (
    <main className="mx-auto max-w-xl pb-[max(24px,env(safe-area-inset-bottom))]" style={{ background: paper.bg, color: paper.ink, minHeight: '100dvh' }}>
      <header className="sticky top-0 z-10 px-4 pb-3 pt-4 backdrop-blur" style={{ background: paperBgTranslucent, borderBottom: `1px solid ${paper.line}` }}>
        <p className={`${pen.className} m-0 text-[22px]`} style={{ color: paper.accent }}>멤버들이 보내온 마음</p>
        <h1 className="m-0 text-lg font-semibold">{year} 받은 한마디</h1>
        <div className="mt-2 flex items-center gap-3">
          <span className="text-sm font-medium">{`회고 ${reflected.length} / ${members.length}명`}</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full" style={{ background: paper.rule }}>
            <div className="h-full rounded-full" style={{ background: paper.accent, width: `${members.length ? (reflected.length / members.length) * 100 : 0}%` }} />
          </div>
        </div>
      </header>

      {notes.length === 0 && (
        <p className="px-6 py-16 text-center text-sm" style={{ color: paper.faint }}>
          아직 받은 한마디가 없어요.<br />일지가 열리는 날부터 하나씩 도착해요.
        </p>
      )}

      <div className="space-y-4 px-4 pt-5">
        {notes.map(m => (
          <article key={m.memberId} className="px-5 pb-4 pt-5" style={letterSheetStyle}>
            <p className={`${pen.className} m-0 whitespace-pre-line text-[23px] leading-[32px]`}>{m.noteToAdmin}</p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <Link href={preview(m.memberId)} className={`${serif.className} flex min-h-11 items-center text-[15px] font-bold`} style={{ color: paper.accent }}>
                — {m.name} ›
              </Link>
              <span className="text-xs" style={{ color: paper.faint }}>
                일지 {m.runCount}편{m.reflectedAt ? ` · ${shortDay(kstDateOf(m.reflectedAt))}` : ''}
              </span>
            </div>
          </article>
        ))}
      </div>

      {silent.length > 0 && (
        <section className="px-5 pt-8">
          <p className="m-0 text-sm" style={{ color: paper.sub }}>한마디 없이 회고만 남긴 멤버 {silent.length}명</p>
          <ul className="m-0 mt-2 flex list-none flex-wrap gap-2 p-0">
            {silent.map(m => (
              <li key={m.memberId}>
                <Link href={preview(m.memberId)} className="inline-flex min-h-11 items-center rounded-full px-4 text-sm" style={{ background: paper.sheet, border: `1px solid ${paper.line}` }}>
                  {m.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}
