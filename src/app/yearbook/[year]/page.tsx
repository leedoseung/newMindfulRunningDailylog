// src/app/yearbook/[year]/page.tsx — 멤버 연말 일지. 본인 것만(URL 에 memberId 없음), 공개일부터.
// 관리자는 ?preview=<memberId> 로 아무 멤버나 미리보기.
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { getAuthFallback, getAuthFromHeaders } from '@/infrastructure/supabase/server-auth'
import { createAdminClient } from '@/infrastructure/supabase/admin-client'
import { isAdmin } from '@/infrastructure/supabase/require-admin'
import { YearbookRepository } from '@/infrastructure/supabase/yearbook-repository'
import { GetYearbookPageUseCase } from '@/application/use-cases/get-yearbook-page'
import { YearbookBook } from '@/presentation/components/yearbook/yearbook-book'
import { YearbookSealed } from '@/presentation/components/yearbook/yearbook-sealed'
import { yearbookToday } from '@/lib/yearbook-today'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: '나의 러닝 일지',
  robots: { index: false, follow: false },
}

type Props = {
  params: Promise<{ year: string }>
  searchParams: Promise<{ preview?: string | string[] }>
}

export default async function YearbookPage({ params, searchParams }: Props) {
  const [{ year }, { preview }] = await Promise.all([params, searchParams])
  const auth = (await getAuthFromHeaders()) ?? (await getAuthFallback())

  const result = await new GetYearbookPageUseCase(new YearbookRepository(createAdminClient()), isAdmin).execute({
    year: Number(year),
    viewerMemberId: auth?.memberId ?? null,
    previewMemberId: typeof preview === 'string' && preview ? preview : null,
    today: yearbookToday(),
  })

  switch (result.kind) {
    case 'notFound':
      notFound()
    case 'login':
      redirect('/login')
    case 'sealed':
      return <YearbookSealed name={result.name} daysLeft={result.daysLeft} />
    case 'book':
      return (
        <YearbookBook
          yearbook={result.yearbook}
          year={Number(year)}
          previewOf={result.previewOf}
          reflection={result.reflection}
          canWriteReflection={result.canWriteReflection}
        />
      )
  }
}
