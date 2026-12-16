// src/infrastructure/supabase/require-admin.ts
import { getServerAuth } from './server-auth'
import { createAdminClient } from './admin-client'

export class AdminGuardError extends Error {
  constructor(public code: 'UNAUTHENTICATED' | 'NOT_ADMIN') {
    super(code)
  }
}

export async function requireAdmin(): Promise<{ userId: string; memberId: string }> {
  const auth = await getServerAuth()
  if (!auth || !auth.memberId) throw new AdminGuardError('UNAUTHENTICATED')

  const admin = createAdminClient()
  const { data, error } = await admin
    .from('members')
    .select('is_admin')
    .eq('id', auth.memberId)
    .single()

  if (error || !data?.is_admin) throw new AdminGuardError('NOT_ADMIN')

  return { userId: auth.userId, memberId: auth.memberId }
}

/** API 라우트용: 관리자면 null, 아니면 401(미인증)/403(비관리자) 응답. */
export async function adminGuardResponse(): Promise<Response | null> {
  try {
    await requireAdmin()
    return null
  } catch (err) {
    if (err instanceof AdminGuardError) {
      const status = err.code === 'UNAUTHENTICATED' ? 401 : 403
      return Response.json({ error: err.code }, { status })
    }
    throw err
  }
}

/** 페이지용: 관리자 여부만 필요할 때 (예외 없이 boolean). */
export async function isAdmin(): Promise<boolean> {
  try {
    await requireAdmin()
    return true
  } catch (err) {
    if (err instanceof AdminGuardError) return false
    throw err
  }
}
