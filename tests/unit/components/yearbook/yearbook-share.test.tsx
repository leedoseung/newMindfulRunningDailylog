// tests/unit/components/yearbook/yearbook-share.test.tsx
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within, fireEvent } from '@testing-library/react'
import type { ShareBase } from '@/domain/yearbook/share-summary'

const capture = vi.fn<(el: HTMLElement, scale: number) => Promise<Blob>>()
const crop = vi.fn<(url: string, w: number, h: number) => Promise<string>>()
vi.mock('@/presentation/lib/capture-png', () => ({
  capturePng: (el: HTMLElement, scale: number) => capture(el, scale),
  coverCropDataUrl: (url: string, w: number, h: number) => crop(url, w, h),
}))

const { YearbookShare } = await import('@/presentation/components/yearbook/yearbook-share')

const base: ShareBase = {
  name: '가람', year: 2026, totalRuns: 128, totalHours: 64,
  topMonth: { month: 7, count: 20 },
  monthCounts: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => ({ month: m, count: m === 7 ? 20 : 5 })),
  photos: ['https://p/1', 'https://p/2'],
}
const reflection = { answers: { meaning: '숨이 차도 웃었던 한 해' }, noteToAdmin: '운영자님 비밀 한마디' }

beforeEach(() => {
  capture.mockReset().mockResolvedValue(new Blob(['png'], { type: 'image/png' }))
  crop.mockReset().mockImplementation(async url => `data:${url}`)
})
afterEach(() => vi.unstubAllGlobals())

describe('<YearbookShare>', () => {
  it('previews a story card with the year summary and the reflection, never the admin note', () => {
    render(<YearbookShare base={base} reflection={reflection} />)
    const card = screen.getByRole('img', { name: /2026 러닝 결산 카드/ })
    expect(card).toHaveTextContent('가람')
    expect(card).toHaveTextContent('128번')
    expect(card).toHaveTextContent('64시간')
    expect(card).toHaveTextContent('7월')
    expect(card).toHaveTextContent('숨이 차도 웃었던 한 해')
    expect(card).not.toHaveTextContent('비밀 한마디')
  })

  it('without a reflection, shows numbers only and a hint to write one', () => {
    render(<YearbookShare base={base} reflection={null} />)
    expect(screen.getByText(/회고를 남기면 카드에 후기가 들어가요/)).toBeInTheDocument()
  })

  it('cycles the card photo through my run photos, and can drop it', () => {
    render(<YearbookShare base={base} reflection={reflection} />)
    const card = screen.getByRole('img', { name: /결산 카드/ })
    expect(within(card).getByTestId('share-photo')).toHaveAttribute('src', 'https://p/1')
    fireEvent.click(screen.getByRole('button', { name: '다른 사진' }))
    expect(within(card).getByTestId('share-photo')).toHaveAttribute('src', 'https://p/2')
    fireEvent.click(screen.getByRole('button', { name: '다른 사진' }))
    expect(within(card).queryByTestId('share-photo')).not.toBeInTheDocument()
  })

  it('makes the image first, then shares the file right inside the next tap', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { ...navigator, share, canShare: () => true })
    render(<YearbookShare base={base} reflection={reflection} />)

    fireEvent.click(screen.getByRole('button', { name: '공유 이미지 만들기' }))
    const go = await screen.findByRole('button', { name: /인스타·카톡으로 공유/ })
    expect(crop).toHaveBeenCalledWith('https://p/1', expect.any(Number), expect.any(Number))
    expect(capture).toHaveBeenCalledWith(expect.any(HTMLElement), 3)

    fireEvent.click(go)
    expect(share).toHaveBeenCalledTimes(1)
    const arg: unknown = share.mock.calls[0]?.[0]
    expect(arg).toMatchObject({ files: [expect.any(File)] })
  })

  it('offers a download when the phone cannot share files', async () => {
    vi.stubGlobal('navigator', { ...navigator, canShare: () => false })
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:card' }))
    render(<YearbookShare base={base} reflection={reflection} />)
    fireEvent.click(screen.getByRole('button', { name: '공유 이미지 만들기' }))
    const save = await screen.findByRole('link', { name: '이미지 저장' })
    expect(save).toHaveAttribute('download', 'running-2026.png')
    expect(save).toHaveAttribute('href', 'blob:card')
  })

  it('still makes the card without the photo when the photo cannot be loaded', async () => {
    crop.mockRejectedValueOnce(new Error('cors'))
    vi.stubGlobal('navigator', { ...navigator, share: vi.fn(), canShare: () => true })
    render(<YearbookShare base={base} reflection={reflection} />)
    fireEvent.click(screen.getByRole('button', { name: '공유 이미지 만들기' }))
    expect(await screen.findByRole('button', { name: /인스타·카톡으로 공유/ })).toBeInTheDocument()
    expect(capture).toHaveBeenCalledTimes(1)
  })

  it('ignores a second tap while the image is being made', async () => {
    vi.stubGlobal('navigator', { ...navigator, share: vi.fn(), canShare: () => true })
    render(<YearbookShare base={base} reflection={reflection} />)
    const make = screen.getByRole('button', { name: '공유 이미지 만들기' })
    fireEvent.click(make)
    fireEvent.click(make)
    await screen.findByRole('button', { name: /인스타·카톡으로 공유/ })
    expect(crop).toHaveBeenCalledTimes(1)
    expect(capture).toHaveBeenCalledTimes(1)
  })

  it('shows a retry message when making the image fails', async () => {
    capture.mockRejectedValueOnce(new Error('boom'))
    render(<YearbookShare base={base} reflection={reflection} />)
    fireEvent.click(screen.getByRole('button', { name: '공유 이미지 만들기' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/다시 시도/)
  })
})
