// tests/unit/components/yearbook/yearbook-book.test.tsx
import { describe, it, expect, vi } from 'vitest'
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react'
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
  quotes: [],
  photos: [],
  comments: [{ runLogId: 'a', memberId: 'f1', memberName: '하나', body: '첫 런 축하해요', createdAt: 't' }],
  likes: [{ runLogId: 'b', memberId: 'f1', memberName: '하나' }],
  letter: { body: '한 해 동안 고마웠어요', updatedAt: 't' },
})

describe('<YearbookBook>', () => {
  it('renders cover, opening, table of contents and every run in full', () => {
    render(<YearbookBook yearbook={yearbook} year={2026} previewOf={null} />)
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

  it('shows the month cover photo and quote, and a rest note for empty months', () => {
    render(<YearbookBook yearbook={yearbook} year={2026} previewOf={null} />)
    const feb = screen.getByRole('region', { name: '2월' })
    expect(within(feb).getByRole('img', { name: '2월 표지 사진' })).toHaveAttribute('src', 'https://p/a')
    expect(within(feb).getByText('“숨이 찼다”')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: '5월' })).toHaveTextContent('쉬어간 달')
  })

  it('shows friends comments, supporters, bookends and the letter', () => {
    render(<YearbookBook yearbook={yearbook} year={2026} previewOf={null} />)
    expect(screen.getByText('첫 런 축하해요')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: /함께 달려준 사람들/ })).toHaveTextContent('하나')
    const ends = screen.getByRole('region', { name: /처음과 지금/ })
    expect(ends).toHaveTextContent('잘할 수 있을까')
    expect(ends).toHaveTextContent('내일도 달리자')
    expect(screen.getByRole('region', { name: /가람에게/ })).toHaveTextContent('한 해 동안 고마웠어요')
  })

  it('omits the letter page when there is no letter, and marks admin previews', () => {
    render(<YearbookBook yearbook={{ ...yearbook, letter: null }} year={2026} previewOf="가람" />)
    expect(screen.queryByRole('region', { name: /가람에게/ })).not.toBeInTheDocument()
    expect(screen.getByText(/관리자 미리보기/)).toBeInTheDocument()
  })
})

describe('<YearbookSealed>', () => {
  it('shows the open date and days left', () => {
    render(<YearbookSealed name="가람" daysLeft={8} />)
    expect(screen.getByText(/12월 28일 월요일/)).toBeInTheDocument()
    expect(screen.getByText('D-8')).toBeInTheDocument()
  })
})

describe('<PrintButton>', () => {
  it('loads lazy images eagerly, then prints', async () => {
    const print = vi.fn()
    vi.stubGlobal('print', print)
    // jsdom 은 이미지를 실제로 불러오지 않음 → src 없는(이미 완료 상태) 이미지로 eager 전환만 검증
    document.body.innerHTML = '<img loading="lazy">'
    render(<PrintButton />)
    fireEvent.click(screen.getByRole('button', { name: /PDF로 저장/ }))
    await waitFor(() => expect(print).toHaveBeenCalled())
    expect(document.querySelector('img')?.getAttribute('loading')).toBe('eager')
  })
})
