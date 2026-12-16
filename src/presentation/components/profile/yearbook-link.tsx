// src/presentation/components/profile/yearbook-link.tsx
// 프로필의 "나의 러닝 일지" 입구 — 홈 배너가 사라진 뒤에도 일지를 다시 보고 PDF 로 저장할 수 있게.
import Link from 'next/link'
import { paper, pen, serif } from '@/presentation/components/yearbook/paper-theme'

export function YearbookProfileLink({ year, runCount }: { year: number; runCount: number }) {
  return (
    <div className="px-4 pt-4">
      <Link
        href={`/yearbook/${year}`}
        prefetch={false}
        className="flex min-h-16 items-center gap-3 rounded-2xl px-4 py-3"
        style={{ background: paper.bg, color: paper.ink, border: `1px solid ${paper.line}`, textDecoration: 'none' }}
      >
        <span aria-hidden className="text-2xl">📔</span>
        <span className="min-w-0 flex-1">
          <span className={`${pen.className} block text-[20px] leading-tight`} style={{ color: paper.accent }}>
            나의 {year} 러닝 일지
          </span>
          <span className={`${serif.className} mt-0.5 block text-[12px]`} style={{ color: paper.sub }}>
            {runCount}편의 기록 · 회고 · PDF 저장
          </span>
        </span>
        <span aria-hidden style={{ color: paper.faint }}>›</span>
      </Link>
    </div>
  )
}
