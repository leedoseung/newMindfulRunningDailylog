// src/presentation/components/yearbook/yearbook-sealed.tsx — 공개일 전 "봉인된 편지" 화면
import Link from 'next/link'
import { YEARBOOK_OPENS_AT_KST, YEARBOOK_YEAR } from '@/domain/yearbook/open-date'
import { formatDay } from './format'
import { paper, pen, serif } from './paper-theme'

export function YearbookSealed({ name, daysLeft }: { name: string; daysLeft: number }) {
  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 px-8 text-center" style={{ background: paper.bg, color: paper.ink }}>
      <div
        aria-hidden
        className="relative flex h-40 w-60 items-center justify-center"
        style={{ background: paper.sheet, border: `1px solid ${paper.line}`, boxShadow: '0 10px 24px rgba(60,40,20,0.15)' }}
      >
        <div className="absolute inset-x-0 top-0 h-20" style={{ background: `linear-gradient(to bottom right, transparent 49.5%, ${paper.line} 50%, transparent 50.5%), linear-gradient(to bottom left, transparent 49.5%, ${paper.line} 50%, transparent 50.5%)` }} />
        <span className="relative mt-6 flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold text-white" style={{ background: paper.accent }}>
          {YEARBOOK_YEAR}
        </span>
      </div>
      <p className={`${pen.className} m-0 text-[28px]`} style={{ color: paper.accent }}>{name}님의 1년이 묶이고 있어요</p>
      <p className={`${serif.className} m-0 text-[17px] leading-relaxed`}>
        올해 쓴 달리기 일지가 한 권으로 엮여<br />{formatDay(YEARBOOK_OPENS_AT_KST)}에 열려요.
      </p>
      <p className={`${serif.className} m-0 text-[40px] font-bold`} style={{ color: paper.accent }}>D-{daysLeft}</p>
      <Link href="/home" className="mt-2 flex min-h-11 items-center rounded-full px-5 text-sm" style={{ border: `1px solid ${paper.line}`, color: paper.sub }}>
        홈으로
      </Link>
    </main>
  )
}
