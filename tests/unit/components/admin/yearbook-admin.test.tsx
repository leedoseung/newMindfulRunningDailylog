// tests/unit/components/admin/yearbook-admin.test.tsx
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { YearbookMemberList } from '@/presentation/components/admin/yearbook-member-list'
import { YearbookMemberEditor } from '@/presentation/components/admin/yearbook-member-editor'

const fetchMock = vi.fn()
const ok = (body: unknown) => ({ ok: true, json: async () => body })

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('fetch', fetchMock)
})

const members = [
  { memberId: 'm1', name: '가람', runCount: 120, hasLetter: true, manualQuoteCount: 2 },
  { memberId: 'm2', name: '나래', runCount: 40, hasLetter: false, manualQuoteCount: 0 },
]

describe('<YearbookMemberList>', () => {
  it('shows progress count and member rows linking to the editor', async () => {
    fetchMock.mockResolvedValueOnce(ok({ members }))
    render(<YearbookMemberList year={2026} />)
    await waitFor(() => expect(screen.getByText('편지 1 / 2')).toBeInTheDocument())
    expect(fetchMock).toHaveBeenCalledWith('/api/admin/yearbook?year=2026')
    const link = screen.getByRole('link', { name: /나래/ })
    expect(link).toHaveAttribute('href', '/admin/yearbook/m2')
  })

  it('filters to members without a letter', async () => {
    fetchMock.mockResolvedValueOnce(ok({ members }))
    render(<YearbookMemberList year={2026} />)
    await screen.findByText('가람')
    fireEvent.click(screen.getByRole('button', { name: /미작성만/ }))
    expect(screen.queryByText('가람')).not.toBeInTheDocument()
    expect(screen.getByText('나래')).toBeInTheDocument()
  })
})

const detail = {
  member: { memberId: 'm1', name: '가람' },
  nav: { index: 0, total: 2, prev: null, next: { memberId: 'm2', name: '나래' } },
  letter: { body: '올해 고마웠어요', updatedAt: '2026-12-16T05:00:00Z' },
  summary: { totalRuns: 2, firstDate: '2026-02-03', firstLine: '첫 시작' },
  months: [
    {
      month: 2,
      quote: { source: 'auto', runLogId: 'r1', quote: '자동 문장' },
      autoQuote: { runLogId: 'r1', quote: '자동 문장' },
      manualPhotoRunLogId: null,
      runs: [
        {
          id: 'r1', date: '2026-02-03', title: '첫 런', photoUrl: 'https://p/r1.jpg', likeCount: 3,
          candidates: [{ text: '떨린다', quote: '떨린다' }, { text: '자동 문장', quote: '자동 문장' }],
        },
        {
          id: 'r2', date: '2026-02-20', title: '둘째 런', photoUrl: 'https://p/r2.jpg', likeCount: 0,
          candidates: [],
        },
      ],
    },
    {
      month: 3,
      quote: { source: 'manual', runLogId: null, quote: '직접 쓴 문장' },
      autoQuote: { runLogId: 'r9', quote: '삼월 자동' },
      manualPhotoRunLogId: null,
      runs: [],
    },
    { month: 4, quote: { source: 'none' }, autoQuote: null, manualPhotoRunLogId: null, runs: [] },
  ],
}

function setupEditor() {
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      const b = JSON.parse(String(init.body))
      if (b.op === 'setLetter') return ok({ letter: { body: b.body, updatedAt: '2026-12-16T06:00:00Z' } })
      return ok({ ok: true })
    }
    if (url.includes('memberId=')) return ok(detail)
    throw new Error(`unexpected fetch ${url}`)
  })
  render(<YearbookMemberEditor year={2026} memberId="m1" />)
}

describe('<YearbookMemberEditor>', () => {
  it('loads the existing letter and month quotes with source badges', async () => {
    setupEditor()
    expect(await screen.findByDisplayValue('올해 고마웠어요')).toBeInTheDocument()
    expect(screen.getByText('“자동 문장”', { selector: 'blockquote' })).toBeInTheDocument()
    expect(screen.getByText('“직접 쓴 문장”', { selector: 'blockquote' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: '2월' })).toHaveTextContent('한 문장 자동')
    expect(screen.getByRole('region', { name: '3월' })).toHaveTextContent('한 문장 직접')
    expect(screen.getByText(/기록 없음/)).toBeInTheDocument()
  })

  it('saves the letter and clears the dirty state', async () => {
    setupEditor()
    const ta = await screen.findByDisplayValue('올해 고마웠어요')
    fireEvent.change(ta, { target: { value: '새 편지' } })
    expect(screen.getByText('저장 안 됨')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '편지 저장' }))
    await waitFor(() => expect(screen.queryByText('저장 안 됨')).not.toBeInTheDocument())
    const post = fetchMock.mock.calls.find(([, i]) => i?.method === 'POST')
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ op: 'setLetter', memberId: 'm1', year: 2026, body: '새 편지' })
  })

  it('picks a sentence and updates that month in place without refetching', async () => {
    setupEditor()
    await screen.findByDisplayValue('올해 고마웠어요')
    const feb = screen.getByRole('region', { name: '2월' })
    fireEvent.click(within(feb).getByRole('button', { name: /일지 보기/ }))
    fireEvent.click(within(feb).getByRole('button', { name: '떨린다' }))
    await waitFor(() => expect(within(feb).getByText('“떨린다”', { selector: 'blockquote' })).toBeInTheDocument())
    const post = fetchMock.mock.calls.find(([, i]) => i?.method === 'POST')
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      memberId: 'm1', year: 2026, op: 'setQuote', month: 2, runLogId: 'r1', quote: '떨린다',
    })
    expect(feb).toHaveTextContent('한 문장 직접')
    expect(fetchMock.mock.calls.filter(([, i]) => i?.method !== 'POST')).toHaveLength(1)
  })

  it('resets a manual quote back to auto', async () => {
    setupEditor()
    await screen.findByDisplayValue('올해 고마웠어요')
    const mar = screen.getByRole('region', { name: '3월' })
    fireEvent.click(within(mar).getByRole('button', { name: '자동으로 되돌리기' }))
    await waitFor(() => expect(within(mar).getByText('“삼월 자동”', { selector: 'blockquote' })).toBeInTheDocument())
    const post = fetchMock.mock.calls.find(([, i]) => i?.method === 'POST')
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({ memberId: 'm1', year: 2026, op: 'resetQuote', month: 3 })
  })

  it('shows member name and next link from the detail response only', async () => {
    setupEditor()
    await screen.findByDisplayValue('올해 고마웠어요')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('가람')
    expect(screen.getByRole('link', { name: /다음.*나래/ })).toHaveAttribute('href', '/admin/yearbook/m2')
    expect(screen.queryByRole('link', { name: /이전/ })).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('shows an error when saving fails', async () => {
    setupEditor()
    const ta = await screen.findByDisplayValue('올해 고마웠어요')
    fetchMock.mockResolvedValueOnce({ ok: false, json: async () => ({ error: 'db down' }) })
    fireEvent.change(ta, { target: { value: 'x' } })
    fireEvent.click(screen.getByRole('button', { name: '편지 저장' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('저장 실패: db down')
    expect(screen.getByText('저장 안 됨')).toBeInTheDocument()
  })

  it('shows the month cover photo (auto: from the quote run) and lets the admin pick another', async () => {
    setupEditor()
    await screen.findByDisplayValue('올해 고마웠어요')
    const feb = screen.getByRole('region', { name: '2월' })
    expect(within(feb).getByRole('img', { name: '2월 표지 사진' })).toHaveAttribute('src', 'https://p/r1.jpg')
    fireEvent.click(within(feb).getByRole('button', { name: /일지 보기/ }))
    fireEvent.click(within(feb).getByRole('button', { name: '2월 20일 사진을 표지로' }))
    await waitFor(() =>
      expect(within(feb).getByRole('img', { name: '2월 표지 사진' })).toHaveAttribute('src', 'https://p/r2.jpg'))
    const post = fetchMock.mock.calls.find(([, i]) => i?.method === 'POST')
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      memberId: 'm1', year: 2026, op: 'setPhoto', month: 2, runLogId: 'r2',
    })
    fireEvent.click(within(feb).getByRole('button', { name: '사진 자동으로' }))
    await waitFor(() =>
      expect(within(feb).getByRole('img', { name: '2월 표지 사진' })).toHaveAttribute('src', 'https://p/r1.jpg'))
  })

  it('shows a placeholder when the month has no photo', async () => {
    setupEditor()
    await screen.findByDisplayValue('올해 고마웠어요')
    const mar = screen.getByRole('region', { name: '3월' })
    expect(within(mar).queryByRole('img')).not.toBeInTheDocument()
    expect(within(mar).getByText('사진 없음')).toBeInTheDocument()
  })
})
