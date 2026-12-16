// src/app/admin/yearbook/page.tsx — 관리자 "받은 한마디". 권한은 admin layout 이 확인.
import { createAdminClient } from '@/infrastructure/supabase/admin-client'
import { YearbookRepository } from '@/infrastructure/supabase/yearbook-repository'
import { YearbookNotes } from '@/presentation/components/admin/yearbook-notes'
import { YEARBOOK_YEAR } from '@/domain/yearbook/open-date'

export const dynamic = 'force-dynamic'

export default async function AdminYearbookPage() {
  const members = await new YearbookRepository(createAdminClient()).listProgress(YEARBOOK_YEAR)
  return <YearbookNotes year={YEARBOOK_YEAR} members={members} />
}
