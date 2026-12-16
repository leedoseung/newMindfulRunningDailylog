// src/presentation/components/home/yearbook-banner.tsx — 홈 상단 "연말 러닝 일지 도착" 배너 (종이 다이어리 톤)
import Link from 'next/link'
import { paper, pen, serif } from '@/presentation/components/yearbook/paper-theme'

export function YearbookBanner({ year, runCount }: { year: number; runCount: number }) {
  return (
    <div style={{ padding: '12px 16px 0' }}>
      <Link
        href={`/yearbook/${year}`}
        prefetch={false}
        className="flex items-center gap-4 px-5 py-4"
        style={{ background: paper.bg, color: paper.ink, border: `1px solid ${paper.line}`, borderRadius: 18, textDecoration: 'none', boxShadow: '0 8px 20px rgba(60,40,20,0.10)' }}
      >
        <span
          aria-hidden
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
          style={{ background: paper.accent }}
        >
          {year}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`${pen.className} block text-[21px] leading-tight`} style={{ color: paper.accent }}>
            {year} 러닝 일지가 도착했어요
          </span>
          <span className={`${serif.className} mt-1 block text-[13px]`} style={{ color: paper.sub }}>
            올해 쓴 {runCount}편의 기록이 한 권이 되었어요
          </span>
        </span>
        <span aria-hidden style={{ color: paper.faint }}>›</span>
      </Link>
    </div>
  )
}
