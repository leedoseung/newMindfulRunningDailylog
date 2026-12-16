// src/app/admin/yearbook/page.tsx — 관리자 권한은 /admin/layout.tsx 에서 검사
import { YearbookMemberList } from '@/presentation/components/admin/yearbook-member-list'
import { YEARBOOK_YEAR } from '@/domain/yearbook/open-date'

export default function Page() {
  return <YearbookMemberList year={YEARBOOK_YEAR} />
}
