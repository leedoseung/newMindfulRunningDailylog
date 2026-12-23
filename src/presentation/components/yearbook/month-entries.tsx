'use client'
// src/presentation/components/yearbook/month-entries.tsx
// 달 표지 아래 일지 목록을 접어 두고, 탭하면 펼침. 목차(#m{n}) 로 오면 그 달을 펼침.
// 일지 본문은 서버에서 렌더된 children 그대로 DOM 에 두고, 접힘은 data-folded + 화면 전용 CSS 로만 숨김.
// hidden 속성은 쓰지 않음: Tailwind preflight 의 [hidden]{display:none!important} 가 cascade layer 안에 있어
// layer 밖 인쇄 CSS 의 !important 로 덮을 수 없음 → PDF 에서 접힌 달이 빠지는 버그가 있었음.
import { useEffect, useState, type ReactNode } from 'react'
import { paper } from './paper-theme'

type Props = { month: number; count: number; children: ReactNode }

export function MonthEntries({ month, count, children }: Props) {
  const [open, setOpen] = useState(false)
  const panelId = `yb-entries-${month}`

  useEffect(() => {
    const onHash = () => { if (window.location.hash === `#m${month}`) setOpen(true) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [month])

  function foldBack() {
    setOpen(false)
    const top = document.getElementById(`m${month}`)
    if (typeof top?.scrollIntoView === 'function') top.scrollIntoView({ block: 'start' })
  }

  const buttonClass = 'min-h-11 w-full rounded-full px-5 text-[15px] font-medium'
  const buttonStyle = { border: `1px solid ${paper.accent}`, color: paper.accent, background: 'transparent' }

  return (
    <>
      <div data-no-print className="mt-8 px-4">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(o => !o)}
          className={buttonClass}
          style={buttonStyle}
        >
          {open ? `${month}월 일지 접기 ▲` : `${month}월 일지 펼치기 · ${count}편 ▼`}
        </button>
      </div>

      <div id={panelId} data-folded={open ? undefined : ""} className="yb-entries mt-6 space-y-5">
        {children}
        {open && (
          <div data-no-print className="px-4 pt-2">
            <button type="button" aria-expanded={open} aria-controls={panelId} onClick={foldBack} className={buttonClass} style={buttonStyle}>
              {month}월 접기 ▲
            </button>
          </div>
        )}
      </div>
    </>
  )
}
