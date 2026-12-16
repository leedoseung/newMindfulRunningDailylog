// tests/unit/components/admin/yearbook-notes.test.tsx
import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { YearbookNotes } from '@/presentation/components/admin/yearbook-notes'
import type { YearbookProgress } from '@/domain/yearbook/reflection'

const p = (over: Partial<YearbookProgress>): YearbookProgress => ({
  memberId: 'x', name: 'x', runCount: 1, noteToAdmin: null, reflectedAt: null, ...over,
})

const members = [
  p({ memberId: 'm1', name: '가람', runCount: 120, noteToAdmin: '앱 덕분에 매일 달렸어요', reflectedAt: '2026-12-28T01:00:00Z' }),
  p({ memberId: 'm2', name: '나래', runCount: 40, noteToAdmin: '고마워요', reflectedAt: '2026-12-29T01:00:00Z' }),
  p({ memberId: 'm3', name: '다온', runCount: 12, reflectedAt: '2026-12-30T01:00:00Z' }),
  p({ memberId: 'm4', name: '라희', runCount: 3 }),
]

describe('<YearbookNotes>', () => {
  it('shows how many members wrote a reflection', () => {
    render(<YearbookNotes year={2026} members={members} />)
    expect(screen.getByText('회고 3 / 4명')).toBeInTheDocument()
  })

  it('lists notes newest first, each linking to that member yearbook preview', () => {
    render(<YearbookNotes year={2026} members={members} />)
    const cards = screen.getAllByRole('article')
    expect(cards).toHaveLength(2)
    expect(cards[0]).toHaveTextContent('나래')
    expect(cards[0]).toHaveTextContent('고마워요')
    expect(cards[1]).toHaveTextContent('앱 덕분에 매일 달렸어요')
    expect(within(cards[1]!).getByRole('link', { name: /가람/ })).toHaveAttribute('href', '/yearbook/2026?preview=m1')
    expect(cards[1]).toHaveTextContent('12월 28일')
  })

  it('counts reflections without a note separately', () => {
    render(<YearbookNotes year={2026} members={members} />)
    expect(screen.getByText(/한마디 없이 회고만 남긴 멤버 1명/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '다온' })).toHaveAttribute('href', '/yearbook/2026?preview=m3')
  })

  it('shows an empty state before anyone writes', () => {
    render(<YearbookNotes year={2026} members={[p({ memberId: 'a', name: '가람' })]} />)
    expect(screen.getByText(/아직 받은 한마디가 없어요/)).toBeInTheDocument()
  })
})
