// tests/unit/api/admin-yearbook.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest'

const guard = await import('../../helpers/require-admin-mock').then(m => m.requireAdminMockModule())
const requireAdmin = guard.requireAdmin
const FakeGuardError = guard.AdminGuardError
vi.mock('@/infrastructure/supabase/require-admin', async () => guard)
vi.mock('@/infrastructure/supabase/admin-client', () => ({ createAdminClient: () => ({}) }))

const repo = {
  listProgress: vi.fn(),
  getLetter: vi.fn(),
  upsertLetter: vi.fn(),
  listQuotes: vi.fn(),
  listRunDigests: vi.fn(),
  listPhotos: vi.fn(),
  upsertPhoto: vi.fn(),
  deletePhoto: vi.fn(),
  upsertQuote: vi.fn(),
  deleteQuote: vi.fn(),
}
vi.mock('@/infrastructure/supabase/yearbook-repository', () => ({
  YearbookRepository: vi.fn().mockImplementation(function () { return repo }),
}))
const { GET, POST } = await import('@/app/api/admin/yearbook/route')

const post = (body: unknown) =>
  POST(new Request('http://x/api/admin/yearbook', { method: 'POST', body: JSON.stringify(body) }))

beforeEach(() => {
  vi.clearAllMocks()
  requireAdmin.mockResolvedValue(undefined)
})

describe('auth', () => {
  it('401 when unauthenticated', async () => {
    requireAdmin.mockRejectedValue(new FakeGuardError('UNAUTHENTICATED'))
    expect((await GET(new Request('http://x/api/admin/yearbook?year=2026'))).status).toBe(401)
  })
  it('403 when not admin', async () => {
    requireAdmin.mockRejectedValue(new FakeGuardError('NOT_ADMIN'))
    expect((await post({ op: 'resetQuote', memberId: 'm', year: 2026, month: 3 })).status).toBe(403)
  })
})

describe('GET', () => {
  it('400 on invalid year', async () => {
    expect((await GET(new Request('http://x/api/admin/yearbook?year=abc'))).status).toBe(400)
  })

  it('returns progress list without memberId', async () => {
    repo.listProgress.mockResolvedValue([{ memberId: 'm1' }])
    const res = await GET(new Request('http://x/api/admin/yearbook?year=2026'))
    expect(repo.listProgress).toHaveBeenCalledWith(2026)
    expect(await res.json()).toEqual({ members: [{ memberId: 'm1' }] })
  })

  it('returns member, nav, letter, summary and month sections with candidates', async () => {
    repo.listProgress.mockResolvedValue([
      { memberId: 'm0', name: '가', runCount: 9, hasLetter: false, manualQuoteCount: 0 },
      { memberId: 'm1', name: '나', runCount: 5, hasLetter: true, manualQuoteCount: 0 },
      { memberId: 'm2', name: '다', runCount: 1, hasLetter: false, manualQuoteCount: 0 },
    ])
    repo.getLetter.mockResolvedValue({ body: '편지', updatedAt: 't' })
    repo.listQuotes.mockResolvedValue([])
    repo.listPhotos.mockResolvedValue([{ month: 2, runLogId: 'r1' }])
    repo.listRunDigests.mockResolvedValue([{
      id: 'r1', date: '2026-02-03', title: '첫 런', thoughtBefore: '설렘',
      thoughtDuring: '', thoughtAfter: '뿌듯', photoUrl: '', likeCount: 2,
    }])
    const res = await GET(new Request('http://x/api/admin/yearbook?year=2026&memberId=m1'))
    const json = await res.json()
    expect(repo.listRunDigests).toHaveBeenCalledWith('m1', 2026)
    expect(json.member).toEqual({ memberId: 'm1', name: '나' })
    expect(json.nav).toEqual({
      index: 1, total: 3,
      prev: { memberId: 'm0', name: '가' }, next: { memberId: 'm2', name: '다' },
    })
    expect(json.letter).toEqual({ body: '편지', updatedAt: 't' })
    expect(json.summary).toEqual({ totalRuns: 1, firstDate: '2026-02-03', firstLine: '설렘' })
    expect(json.months).toHaveLength(11)
    expect(json.months[0].autoQuote).toEqual({ runLogId: 'r1', quote: '뿌듯' })
    expect(json.months[0].manualPhotoRunLogId).toBe('r1')
    expect(json.months[1].manualPhotoRunLogId).toBeNull()
    expect(json.months[0].runs[0].candidates).toEqual([
      { text: '설렘', quote: '설렘' }, { text: '뿌듯', quote: '뿌듯' },
    ])
  })
})

describe('POST', () => {
  it('400 on invalid body', async () => {
    expect((await post({ op: 'setLetter', memberId: 'm1' })).status).toBe(400)
    expect((await post({ op: 'setQuote', memberId: 'm1', year: 2026, month: 13, runLogId: null, quote: 'x' })).status).toBe(400)
    expect((await post({ op: 'setQuote', memberId: 'm1', year: 2026, month: 3, runLogId: null, quote: '  ' })).status).toBe(400)
  })

  it('400 on invalid JSON', async () => {
    const res = await POST(new Request('http://x/api/admin/yearbook', { method: 'POST', body: '{' }))
    expect(res.status).toBe(400)
  })

  it('setLetter upserts', async () => {
    repo.upsertLetter.mockResolvedValue({ body: '고마워', updatedAt: 't' })
    const res = await post({ op: 'setLetter', memberId: 'm1', year: 2026, body: '고마워' })
    expect(repo.upsertLetter).toHaveBeenCalledWith({ memberId: 'm1', year: 2026, body: '고마워' })
    expect(await res.json()).toEqual({ letter: { body: '고마워', updatedAt: 't' } })
  })

  it('setQuote trims and upserts', async () => {
    const res = await post({ op: 'setQuote', memberId: 'm1', year: 2026, month: 3, runLogId: 'r1', quote: ' 봄 ' })
    expect(res.status).toBe(200)
    expect(repo.upsertQuote).toHaveBeenCalledWith({ memberId: 'm1', year: 2026, month: 3, runLogId: 'r1', quote: '봄' })
  })

  it('resetQuote deletes', async () => {
    await post({ op: 'resetQuote', memberId: 'm1', year: 2026, month: 3 })
    expect(repo.deleteQuote).toHaveBeenCalledWith({ memberId: 'm1', year: 2026, month: 3 })
  })

  it('setPhoto upserts and resetPhoto deletes', async () => {
    expect((await post({ op: 'setPhoto', memberId: 'm1', year: 2026, month: 3, runLogId: 'r1' })).status).toBe(200)
    expect(repo.upsertPhoto).toHaveBeenCalledWith({ memberId: 'm1', year: 2026, month: 3, runLogId: 'r1' })
    await post({ op: 'resetPhoto', memberId: 'm1', year: 2026, month: 3 })
    expect(repo.deletePhoto).toHaveBeenCalledWith({ memberId: 'm1', year: 2026, month: 3 })
  })

  it('400 when setPhoto has no runLogId', async () => {
    expect((await post({ op: 'setPhoto', memberId: 'm1', year: 2026, month: 3, runLogId: '' })).status).toBe(400)
  })

  it('500 when repository throws', async () => {
    repo.deleteQuote.mockRejectedValue(new Error('db down'))
    const res = await post({ op: 'resetQuote', memberId: 'm1', year: 2026, month: 3 })
    expect(res.status).toBe(500)
  })
})
