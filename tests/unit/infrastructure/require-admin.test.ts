// tests/unit/infrastructure/require-admin.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/infrastructure/supabase/server-auth', () => ({
  getServerAuth: vi.fn(),
}))
vi.mock('@/infrastructure/supabase/admin-client', () => ({
  createAdminClient: vi.fn(),
}))

import { requireAdmin } from '@/infrastructure/supabase/require-admin'
import { getServerAuth } from '@/infrastructure/supabase/server-auth'
import { createAdminClient } from '@/infrastructure/supabase/admin-client'

function mockAdminClient(row: { is_admin: boolean } | null, error: { message: string } | null = null) {
  const single = vi.fn().mockResolvedValue({ data: row, error })
  const eq = vi.fn().mockReturnValue({ single })
  const select = vi.fn().mockReturnValue({ eq })
  const from = vi.fn().mockReturnValue({ select })
  ;(createAdminClient as ReturnType<typeof vi.fn>).mockReturnValue({ from })
  return { from, select, eq, single }
}

beforeEach(() => vi.clearAllMocks())

describe('requireAdmin', () => {
  it('throws UNAUTHENTICATED when no auth', async () => {
    ;(getServerAuth as ReturnType<typeof vi.fn>).mockResolvedValue(null)
    await expect(requireAdmin()).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
  })

  it('throws UNAUTHENTICATED when authed but no member_id', async () => {
    ;(getServerAuth as ReturnType<typeof vi.fn>).mockResolvedValue({ userId: 'u1', memberId: null })
    await expect(requireAdmin()).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
  })

  it('throws NOT_ADMIN when is_admin=false', async () => {
    ;(getServerAuth as ReturnType<typeof vi.fn>).mockResolvedValue({ userId: 'u1', memberId: 'm1' })
    mockAdminClient({ is_admin: false })
    await expect(requireAdmin()).rejects.toMatchObject({ code: 'NOT_ADMIN' })
  })

  it('returns ids when is_admin=true', async () => {
    ;(getServerAuth as ReturnType<typeof vi.fn>).mockResolvedValue({ userId: 'u1', memberId: 'm1' })
    mockAdminClient({ is_admin: true })
    await expect(requireAdmin()).resolves.toEqual({ userId: 'u1', memberId: 'm1' })
  })
})

describe('adminGuardResponse', () => {
  it('returns null for an admin', async () => {
    const { adminGuardResponse } = await import('@/infrastructure/supabase/require-admin')
    ;(getServerAuth as ReturnType<typeof vi.fn>).mockResolvedValue({ userId: 'u', memberId: 'm' })
    mockAdminClient({ is_admin: true })
    expect(await adminGuardResponse()).toBeNull()
  })

  it('returns 401 when unauthenticated', async () => {
    const { adminGuardResponse } = await import('@/infrastructure/supabase/require-admin')
    ;(getServerAuth as ReturnType<typeof vi.fn>).mockResolvedValue(null)
    const res = await adminGuardResponse()
    expect(res?.status).toBe(401)
    expect(await res?.json()).toEqual({ error: 'UNAUTHENTICATED' })
  })

  it('returns 403 when not admin', async () => {
    const { adminGuardResponse } = await import('@/infrastructure/supabase/require-admin')
    ;(getServerAuth as ReturnType<typeof vi.fn>).mockResolvedValue({ userId: 'u', memberId: 'm' })
    mockAdminClient({ is_admin: false })
    const res = await adminGuardResponse()
    expect(res?.status).toBe(403)
    expect(await res?.json()).toEqual({ error: 'NOT_ADMIN' })
  })
})

describe('isAdmin', () => {
  it('true for admin, false for non-admin or logged out', async () => {
    const { isAdmin } = await import('@/infrastructure/supabase/require-admin')
    ;(getServerAuth as ReturnType<typeof vi.fn>).mockResolvedValue({ userId: 'u', memberId: 'm' })
    mockAdminClient({ is_admin: true })
    expect(await isAdmin()).toBe(true)
    mockAdminClient({ is_admin: false })
    expect(await isAdmin()).toBe(false)
    ;(getServerAuth as ReturnType<typeof vi.fn>).mockResolvedValue(null)
    expect(await isAdmin()).toBe(false)
  })
})
