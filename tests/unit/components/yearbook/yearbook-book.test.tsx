// tests/unit/components/yearbook/yearbook-book.test.tsx
import { describe, it, expect, vi } from 'vitest'
import { render, screen, within, fireEvent } from '@testing-library/react'
import { YearbookBook } from '@/presentation/components/yearbook/yearbook-book'
import { YearbookSealed } from '@/presentation/components/yearbook/yearbook-sealed'
import { PrintButton } from '@/presentation/components/yearbook/print-button'
import { buildYearbook } from '@/domain/yearbook/build-yearbook'
import type { YearbookRunRow } from '@/domain/yearbook/types'

function run(over: Partial<YearbookRunRow>): YearbookRunRow {
  return {
    id: 'r', date: '2026-03-01', title: '제목', thoughtBefore: '', thoughtDuring: '', thoughtAfter: '',
    photoUrl: '', runTime: null, durationMin: 30, location: '', ...over,
  }
}

const yearbook = buildYearbook({
  memberId: 'me',
  memberName: '가람',
  runs: [
    run({ id: 'a', date: '2026-02-03', title: '첫 런', thoughtBefore: '잘할 수 있을까', thoughtAfter: '숨이 찼다', photoUrl: 'https://p/a', runTime: '06:40', location: '한강', durationMin: 32 }),
    run({ id: 'b', date: '2026-12-10', title: '마지막 런', thoughtBefore: '춥다', thoughtAfter: '내일도 달리자' }),
  ],
  comments: [{ runLogId: 'a', memberId: 'f1', memberName: '하나', body: '첫 런 축하해요', createdAt: 't' }],
  likes: [{ runLogId: 'b', memberId: 'f1', memberName: '하나' }],
})

const base = { yearbook, year: 2026, previewOf: null, reflection: null, canWriteReflection: false }

describe('<YearbookBook>', () => {
  it('renders cover, opening, table of contents and every run in full', () => {
    render(<YearbookBook {...base} />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('가람')
    expect(screen.getByText(/2편의 기록/)).toBeInTheDocument()
    const opening = screen.getByRole('region', { name: /이렇게 시작했어요/ })
    expect(opening).toHaveTextContent('잘할 수 있을까')
    const toc = screen.getByRole('navigation', { name: '목차' })
    expect(within(toc).getByRole('link', { name: /^2월/ })).toHaveAttribute('href', '#m2')
    expect(screen.getByText('첫 런')).toBeInTheDocument()
    expect(screen.getByText('마지막 런')).toBeInTheDocument()
    expect(screen.getAllByText('숨이 찼다').length).toBeGreaterThan(0)
  })

  it('fills a photo-less month cover with a handwritten note: quote, run count and most-run place', () => {
    const noPhoto = buildYearbook({
      memberId: 'me',
      memberName: '가람',
      runs: [
        run({ id: 'x', date: '2026-03-02', thoughtAfter: '봄바람이 좋았다', location: '오금천' }),
        run({ id: 'y', date: '2026-03-09', location: '오금천' }),
      ],
      comments: [],
      likes: [],
    })
    render(<YearbookBook {...base} yearbook={noPhoto} />)
    const mar = screen.getByRole('region', { name: '3월' })
    expect(within(mar).queryByRole('img')).not.toBeInTheDocument()
    const note = within(mar).getByRole('figure', { name: '3월 쪽지' })
    expect(note).toHaveTextContent('봄바람이 좋았다')
    expect(note).toHaveTextContent('이 달 2번 달렸어요')
    expect(note).toHaveTextContent('자주 달린 곳 오금천')
  })

  it('keeps each month folded under its cover until tapped, then folds back', () => {
    render(<YearbookBook {...base} />)
    const feb = screen.getByRole('region', { name: '2월' })
    const open = within(feb).getByRole('button', { name: /^2월 일지 펼치기 · 1편/ })
    const panel = document.getElementById(open.getAttribute('aria-controls') ?? '')
    expect(open).toHaveAttribute('aria-expanded', 'false')
    expect(panel).toHaveAttribute('data-folded')
    fireEvent.click(open)
    expect(panel).not.toHaveAttribute('data-folded')
    const fold = within(feb).getByRole('button', { name: '2월 접기 ▲' })
    expect(fold).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(fold)
    expect(panel).toHaveAttribute('data-folded')
  })

  it('opens a month when its table-of-contents link is followed', () => {
    render(<YearbookBook {...base} />)
    window.location.hash = '#m12'
    fireEvent(window, new HashChangeEvent('hashchange'))
    const dec = screen.getByRole('region', { name: '12월' })
    expect(within(dec).getByRole('button', { name: /^12월 일지 접기/ })).toHaveAttribute('aria-expanded', 'true')
    window.location.hash = ''
  })

  it('has no fold button for a rest month', () => {
    render(<YearbookBook {...base} />)
    expect(within(screen.getByRole('region', { name: '5월' })).queryByRole('button')).not.toBeInTheDocument()
  })

  it('prints every month unfolded: folded entries stay in the page and are hidden on screen only', () => {
    const { container } = render(<YearbookBook {...base} />)
    // Tailwind preflight 의 [hidden]{display:none!important} 는 layer 안이라 인쇄 CSS 로 못 이김 → hidden 속성 금지
    expect(container.querySelector('.yb-entries[hidden]')).toBeNull()
    expect(screen.getByRole('article', { name: '첫 런', hidden: true })).toBeInTheDocument()
    const css = container.querySelector('style')?.textContent ?? ''
    expect(css).toMatch(/@media screen\s*\{\s*\.yb-entries\[data-folded\]\s*\{\s*display:\s*none/)
  })

  it('lays out before/during/after as label + text columns so wrapped lines stay aligned', () => {
    render(<YearbookBook {...base} />)
    fireEvent.click(screen.getByRole('button', { name: /^2월 일지 펼치기/ }))
    const entry = screen.getByRole('article', { name: '첫 런' })
    expect(within(entry).getAllByRole('term').map(t => t.textContent)).toEqual(['전', '후'])
    expect(within(entry).getAllByRole('definition').map(d => d.textContent)).toEqual(['잘할 수 있을까', '숨이 찼다'])
  })

  it('shows the month cover photo and quote, and a rest note for empty months', () => {
    render(<YearbookBook {...base} />)
    const feb = screen.getByRole('region', { name: '2월' })
    expect(within(feb).getByRole('img', { name: '2월 표지 사진' })).toHaveAttribute('src', 'https://p/a')
    expect(within(feb).getByText('“숨이 찼다”')).toBeInTheDocument()
    expect(within(feb).getByText('2월 3일, 한강')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: '5월' })).toHaveTextContent('쉬어간 달')
  })

  it('shows friends comments, supporters and bookends', () => {
    render(<YearbookBook {...base} />)
    expect(screen.getByText('첫 런 축하해요')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /함께 달려준 사람들/ })).toHaveTextContent('하나')
    const ends = screen.getByRole('region', { name: /처음과 지금/ })
    expect(ends).toHaveTextContent('잘할 수 있을까')
    expect(ends).toHaveTextContent('내일도 달리자')
  })

  it('ends with the reflection form for the member, after the bookends', () => {
    render(<YearbookBook {...base} canWriteReflection />)
    const ends = screen.getByRole('region', { name: /처음과 지금/ })
    const form = screen.getByRole('region', { name: /직접 적어볼까요/ })
    expect(ends.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByRole('button', { name: '회고 남기기' })).toBeInTheDocument()
  })

  it('offers the Instagram story card to the member, but not in admin preview', () => {
    const { unmount } = render(<YearbookBook {...base} canWriteReflection />)
    expect(screen.getByRole('region', { name: '인스타에 공유하기' })).toBeInTheDocument()
    unmount()
    render(<YearbookBook {...base} previewOf="가람" />)
    expect(screen.queryByRole('region', { name: '인스타에 공유하기' })).not.toBeInTheDocument()
  })

  it('shows a saved reflection read-only in admin preview', () => {
    render(<YearbookBook {...base} previewOf="가람" reflection={{ answers: { meaning: '숨' }, noteToAdmin: null }} />)
    expect(screen.getByText(/관리자 미리보기/)).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /나의 2026 회고/ })).toHaveTextContent('숨')
    expect(screen.queryByRole('button', { name: '수정' })).not.toBeInTheDocument()
  })
})

describe('<YearbookSealed>', () => {
  it('shows the open date and days left', () => {
    render(<YearbookSealed name="가람" daysLeft={8} />)
    expect(screen.getByText(/12월 23일 수요일/)).toBeInTheDocument()
    expect(screen.getByText('D-8')).toBeInTheDocument()
  })
})

describe('<PrintButton>', () => {
  function pendingImg(): HTMLImageElement {
    const img = document.createElement('img')
    img.setAttribute('loading', 'lazy')
    Object.defineProperty(img, 'complete', { value: false, configurable: true })
    document.body.appendChild(img)
    return img
  }

  it('prints right inside the tap when every photo is already loaded (iOS needs the tap)', () => {
    const print = vi.fn()
    vi.stubGlobal('print', print)
    document.body.innerHTML = '<img loading="lazy">'
    render(<PrintButton />)
    fireEvent.click(screen.getByRole('button', { name: /PDF로 저장/ }))
    expect(print).toHaveBeenCalledTimes(1)
  })

  it('loads lazy photos first, then asks for a second tap that prints synchronously', async () => {
    const print = vi.fn()
    vi.stubGlobal('print', print)
    document.body.innerHTML = ''
    const img = pendingImg()
    render(<PrintButton />)

    fireEvent.click(screen.getByRole('button', { name: /PDF로 저장/ }))
    expect(print).not.toHaveBeenCalled()
    expect(img.getAttribute('loading')).toBe('eager')
    expect(screen.getByRole('button', { name: /사진 불러오는 중/ })).toBeDisabled()

    img.dispatchEvent(new Event('load'))
    const ready = await screen.findByRole('button', { name: /준비됐어요/ })
    fireEvent.click(ready)
    expect(print).toHaveBeenCalledTimes(1)
  })

  it('tells home-screen app users on iOS to open it in Safari', () => {
    vi.stubGlobal('navigator', { ...navigator, standalone: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })
    render(<PrintButton />)
    expect(screen.getByText(/Safari에서 열어/)).toBeInTheDocument()
    vi.unstubAllGlobals()
  })
})
