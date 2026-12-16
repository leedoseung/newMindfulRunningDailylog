// tests/unit/components/yearbook/reflection-section.test.tsx
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { ReflectionSection } from '@/presentation/components/yearbook/reflection-section'

const fetchMock = vi.fn()
beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

function ok(body: unknown) {
  return Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))
}

describe('<ReflectionSection>', () => {
  it('shows the three questions and the note box when nothing is written yet', () => {
    render(<ReflectionSection name="가람" year={2026} initial={null} canWrite />)
    expect(screen.getByLabelText('올해 달리기는 나에게 어떤 의미였나요?')).toBeInTheDocument()
    expect(screen.getByLabelText(/가장 기억에 남는 달리기/)).toBeInTheDocument()
    expect(screen.getByLabelText('2027년의 나에게 한마디')).toBeInTheDocument()
    expect(screen.getByLabelText(/운영자에게 한마디/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '회고 남기기' })).toBeDisabled()
  })

  it('saves and then shows the written reflection as the last page', async () => {
    fetchMock.mockReturnValue(ok({ reflection: { answers: { meaning: '숨을 고르는 시간' }, noteToAdmin: '고마워요' } }))
    render(<ReflectionSection name="가람" year={2026} initial={null} canWrite />)
    fireEvent.change(screen.getByLabelText('올해 달리기는 나에게 어떤 의미였나요?'), { target: { value: ' 숨을 고르는 시간 ' } })
    fireEvent.change(screen.getByLabelText(/운영자에게 한마디/), { target: { value: '고마워요' } })
    fireEvent.click(screen.getByRole('button', { name: '회고 남기기' }))

    await waitFor(() => expect(screen.getByRole('region', { name: /나의 2026 회고/ })).toBeInTheDocument())
    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe('/api/yearbook/reflection')
    expect(JSON.parse(String(init?.body))).toEqual({
      answers: { meaning: ' 숨을 고르는 시간 ', moment: '', next: '' },
      noteToAdmin: '고마워요',
    })
    const page = screen.getByRole('region', { name: /나의 2026 회고/ })
    expect(page).toHaveTextContent('숨을 고르는 시간')
    expect(page).not.toHaveTextContent('가장 기억에 남는') // 답하지 않은 질문은 숨김
    expect(page).toHaveTextContent('보낸 한마디')
    expect(page).toHaveTextContent('고마워요')
  })

  it('shows an error and keeps the text when saving fails', async () => {
    fetchMock.mockReturnValue(Promise.resolve(new Response('{"error":"CLOSED"}', { status: 403 })))
    render(<ReflectionSection name="가람" year={2026} initial={null} canWrite />)
    fireEvent.change(screen.getByLabelText('2027년의 나에게 한마디'), { target: { value: '계속 달리자' } })
    fireEvent.click(screen.getByRole('button', { name: '회고 남기기' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/기간/)
    expect(screen.getByLabelText('2027년의 나에게 한마디')).toHaveValue('계속 달리자')
  })

  it('lets the member edit a saved reflection', () => {
    render(<ReflectionSection name="가람" year={2026} initial={{ answers: { next: '계속 달리자' }, noteToAdmin: null }} canWrite />)
    const page = screen.getByRole('region', { name: /나의 2026 회고/ })
    expect(page).toHaveTextContent('계속 달리자')
    expect(page).not.toHaveTextContent('보낸 한마디')
    fireEvent.click(within(page).getByRole('button', { name: '수정' }))
    expect(screen.getByLabelText('2027년의 나에게 한마디')).toHaveValue('계속 달리자')
  })

  it('is read-only when the member cannot write (admin preview / period over)', () => {
    const { unmount } = render(<ReflectionSection name="가람" year={2026} initial={{ answers: { meaning: '숨' }, noteToAdmin: '감사' }} canWrite={false} />)
    expect(screen.queryByRole('button', { name: '수정' })).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: /나의 2026 회고/ })).toHaveTextContent('숨')

    unmount()
    render(<ReflectionSection name="가람" year={2026} initial={null} canWrite={false} />)
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.getByText(/아직 회고를 남기지 않았어요/)).toBeInTheDocument()
  })
})
