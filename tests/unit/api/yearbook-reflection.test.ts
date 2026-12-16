// tests/unit/api/yearbook-reflection.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest'

const auth = vi.fn()
const today = vi.fn()
const upsert = vi.fn()

vi.mock('@/infrastructure/supabase/server-auth', () => ({ getServerAuth: () => auth() }))
vi.mock('@/lib/yearbook-today', () => ({ yearbookToday: () => today() }))
vi.mock('@/infrastructure/supabase/admin-client', () => ({ createAdminClient: () => ({}) }))
vi.mock('@/infrastructure/supabase/yearbook-repository', () => ({
  YearbookRepository: class {
    upsertReflection(...args: unknown[]) { return upsert(...args) }
  },
}))

import { POST } from '@/app/api/yearbook/reflection/route'

function req(body: unknown) {
  return new Request('http://x/api/yearbook/reflection', {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}
const good = { answers: { meaning: '  숨을 고르는 시간  ' }, noteToAdmin: '앱 고마워요' }

beforeEach(() => {
  auth.mockReset().mockResolvedValue({ userId: 'u', memberId: 'me' })
  today.mockReset().mockReturnValue('2026-12-28')
  upsert.mockReset().mockResolvedValue(undefined)
})

describe('POST /api/yearbook/reflection', () => {
  it('401 when not logged in', async () => {
    auth.mockResolvedValue(null)
    expect((await POST(req(good))).status).toBe(401)
  })

  it('403 when the account has no member link', async () => {
    auth.mockResolvedValue({ userId: 'u', memberId: null })
    expect((await POST(req(good))).status).toBe(403)
  })

  it('403 before the open date and after the edit period', async () => {
    today.mockReturnValue('2026-12-27')
    expect((await POST(req(good))).status).toBe(403)
    today.mockReturnValue('2027-02-01')
    expect((await POST(req(good))).status).toBe(403)
    expect(upsert).not.toHaveBeenCalled()
  })

  it('400 on bad JSON, empty or too long input', async () => {
    expect((await POST(req('{'))).status).toBe(400)
    expect((await POST(req({ answers: {}, noteToAdmin: ' ' }))).status).toBe(400)
    expect((await POST(req({ answers: { meaning: 'x'.repeat(1001) }, noteToAdmin: null }))).status).toBe(400)
    expect(upsert).not.toHaveBeenCalled()
  })

  it('saves the cleaned reflection for the logged-in member only (ignores memberId in body)', async () => {
    const res = await POST(req({ ...good, memberId: 'someone-else' }))
    expect(res.status).toBe(200)
    expect(upsert).toHaveBeenCalledWith('me', 2026, { answers: { meaning: '숨을 고르는 시간' }, noteToAdmin: '앱 고마워요' })
    expect(await res.json()).toEqual({ reflection: { answers: { meaning: '숨을 고르는 시간' }, noteToAdmin: '앱 고마워요' } })
  })

  it('500 when saving fails', async () => {
    upsert.mockRejectedValue(new Error('db'))
    expect((await POST(req(good))).status).toBe(500)
  })
})
