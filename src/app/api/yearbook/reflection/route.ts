// src/app/api/yearbook/reflection/route.ts
// 멤버가 연말 일지 마지막 장에서 1년 회고 + 운영자에게 한마디를 남김. 본인 것만(memberId 는 세션에서).
import { NextResponse } from 'next/server'
import { getServerAuth } from '@/infrastructure/supabase/server-auth'
import { createAdminClient } from '@/infrastructure/supabase/admin-client'
import { YearbookRepository } from '@/infrastructure/supabase/yearbook-repository'
import { YEARBOOK_YEAR } from '@/domain/yearbook/open-date'
import { isReflectionEditable, validateReflection } from '@/domain/yearbook/reflection'
import { yearbookToday } from '@/lib/yearbook-today'

export async function POST(req: Request) {
  const auth = await getServerAuth()
  if (!auth) return NextResponse.json({ error: 'UNAUTHENTICATED' }, { status: 401 })
  if (!auth.memberId) return NextResponse.json({ error: 'NO_MEMBER_LINK' }, { status: 403 })
  if (!isReflectionEditable(yearbookToday())) return NextResponse.json({ error: 'CLOSED' }, { status: 403 })

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'INVALID' }, { status: 400 })
  }
  const v = validateReflection(body)
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 })

  try {
    await new YearbookRepository(createAdminClient()).upsertReflection(auth.memberId, YEARBOOK_YEAR, v.value)
    return NextResponse.json({ reflection: v.value })
  } catch (err) {
    console.error('[yearbook/reflection]', err)
    return NextResponse.json({ error: 'SAVE_FAILED' }, { status: 500 })
  }
}
