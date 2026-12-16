// src/app/admin/yearbook/[memberId]/page.tsx
import { YearbookMemberEditor } from '@/presentation/components/admin/yearbook-member-editor'
import { YEARBOOK_YEAR } from '@/domain/yearbook/open-date'

export default async function Page({ params }: { params: Promise<{ memberId: string }> }) {
  const { memberId } = await params
  return <YearbookMemberEditor year={YEARBOOK_YEAR} memberId={memberId} />
}
