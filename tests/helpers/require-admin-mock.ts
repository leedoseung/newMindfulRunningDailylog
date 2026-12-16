// tests/helpers/require-admin-mock.ts
// require-admin 모듈 mock 팩토리 — adminGuardResponse 가 mock 된 requireAdmin 결과를 따르게 함.
import { vi } from 'vitest'

export function requireAdminMockModule() {
  class AdminGuardError extends Error {
    constructor(public code: string) { super(code) }
  }
  const requireAdmin = vi.fn()
  async function adminGuardResponse(): Promise<Response | null> {
    try {
      await requireAdmin()
      return null
    } catch (err) {
      if (err instanceof AdminGuardError) {
        return Response.json({ error: err.code }, { status: err.code === 'UNAUTHENTICATED' ? 401 : 403 })
      }
      throw err
    }
  }
  return { requireAdmin, AdminGuardError, adminGuardResponse }
}
