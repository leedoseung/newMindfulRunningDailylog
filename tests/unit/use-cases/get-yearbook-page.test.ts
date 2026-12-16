// tests/unit/use-cases/get-yearbook-page.test.ts
import { describe, it, expect, vi } from 'vitest'
import { GetYearbookPageUseCase } from '@/application/use-cases/get-yearbook-page'
import type { IYearbookPageRepository } from '@/domain/repositories/yearbook-repository'

function repo(names: Record<string, string> = { me: '가람', other: '나래' }): IYearbookPageRepository {
  return {
    getMemberName: vi.fn(async (id: string) => names[id] ?? null),
    listRunsFull: vi.fn(async () => []),
    listQuotes: vi.fn(async () => []),
    listPhotos: vi.fn(async () => []),
    listComments: vi.fn(async () => []),
    listLikes: vi.fn(async () => []),
    getLetter: vi.fn(async () => ({ body: '고마워요', updatedAt: 't' })),
  }
}

const BEFORE = '2026-12-20'
const AFTER = '2026-12-28'

describe('GetYearbookPageUseCase', () => {
  it('404 for a year other than the yearbook year', async () => {
    const uc = new GetYearbookPageUseCase(repo(), async () => false)
    expect(await uc.execute({ year: 2025, viewerMemberId: 'me', previewMemberId: null, today: AFTER }))
      .toEqual({ kind: 'notFound' })
  })

  it('asks to log in when there is no member', async () => {
    const uc = new GetYearbookPageUseCase(repo(), async () => false)
    expect(await uc.execute({ year: 2026, viewerMemberId: null, previewMemberId: null, today: AFTER }))
      .toEqual({ kind: 'login' })
  })

  it('is sealed for members before the open date (no data loaded)', async () => {
    const r = repo()
    const uc = new GetYearbookPageUseCase(r, async () => false)
    expect(await uc.execute({ year: 2026, viewerMemberId: 'me', previewMemberId: null, today: BEFORE }))
      .toEqual({ kind: 'sealed', name: '가람', daysLeft: 8 })
    expect(r.listRunsFull).not.toHaveBeenCalled()
    expect(r.getLetter).not.toHaveBeenCalled()
  })

  it('shows the viewer their own yearbook after the open date', async () => {
    const r = repo()
    const uc = new GetYearbookPageUseCase(r, async () => false)
    const out = await uc.execute({ year: 2026, viewerMemberId: 'me', previewMemberId: null, today: AFTER })
    expect(out.kind).toBe('book')
    expect(r.listRunsFull).toHaveBeenCalledWith('me', 2026)
    expect(r.getLetter).toHaveBeenCalledWith('me', 2026)
    if (out.kind === 'book') {
      expect(out.yearbook.name).toBe('가람')
      expect(out.yearbook.letter).toBe('고마워요')
      expect(out.previewOf).toBeNull()
    }
  })

  it('never shows another member to a non-admin, even with ?preview', async () => {
    const r = repo()
    const uc = new GetYearbookPageUseCase(r, async () => false)
    expect(await uc.execute({ year: 2026, viewerMemberId: 'me', previewMemberId: 'other', today: AFTER }))
      .toEqual({ kind: 'notFound' })
    expect(r.listRunsFull).not.toHaveBeenCalled()
  })

  it('lets an admin preview any member before the open date', async () => {
    const r = repo()
    const uc = new GetYearbookPageUseCase(r, async () => true)
    const out = await uc.execute({ year: 2026, viewerMemberId: 'me', previewMemberId: 'other', today: BEFORE })
    expect(out.kind).toBe('book')
    expect(r.listRunsFull).toHaveBeenCalledWith('other', 2026)
    if (out.kind === 'book') expect(out.previewOf).toBe('나래')
  })

  it('lets an admin see their own before the open date', async () => {
    const uc = new GetYearbookPageUseCase(repo(), async () => true)
    expect((await uc.execute({ year: 2026, viewerMemberId: 'me', previewMemberId: null, today: BEFORE })).kind).toBe('book')
  })

  it('404 when the previewed member does not exist', async () => {
    const uc = new GetYearbookPageUseCase(repo(), async () => true)
    expect(await uc.execute({ year: 2026, viewerMemberId: 'me', previewMemberId: 'ghost', today: AFTER }))
      .toEqual({ kind: 'notFound' })
  })
})
