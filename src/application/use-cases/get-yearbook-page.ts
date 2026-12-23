// src/application/use-cases/get-yearbook-page.ts
// 멤버 연말 일지 — 본인만, 공개일(YEARBOOK_OPENS_AT_KST)부터. 관리자는 아무 멤버나 미리보기.
import { YEARBOOK_YEAR, daysUntilOpen, isYearbookOpen } from '@/domain/yearbook/open-date'
import { buildYearbook, type Yearbook } from '@/domain/yearbook/build-yearbook'
import type { IYearbookPageRepository } from '@/domain/repositories/yearbook-repository'
import { isReflectionEditable, type Reflection } from '@/domain/yearbook/reflection'

export type YearbookPageResult =
  | { kind: 'notFound' }
  | { kind: 'login' }
  | { kind: 'sealed'; name: string; daysLeft: number }
  | {
      kind: 'book'
      yearbook: Yearbook
      previewOf: string | null
      reflection: Reflection | null
      /** 본인 것이고 작성 기간(공개일 ~ 1월 말)일 때만 */
      canWriteReflection: boolean
    }

type Input = {
  year: number
  viewerMemberId: string | null
  previewMemberId: string | null
  /** KST 'YYYY-MM-DD' */
  today: string
}

export class GetYearbookPageUseCase {
  constructor(private repo: IYearbookPageRepository, private isAdmin: () => Promise<boolean>) {}

  async execute({ year, viewerMemberId, previewMemberId, today }: Input): Promise<YearbookPageResult> {
    if (year !== YEARBOOK_YEAR) return { kind: 'notFound' }
    if (!viewerMemberId) return { kind: 'login' }

    const targetId = previewMemberId ?? viewerMemberId
    const isPreview = targetId !== viewerMemberId
    // 다른 사람 것은 관리자만. 본인 것은 공개일 전이면 관리자만.
    const needsAdmin = isPreview || !isYearbookOpen(today, false)
    const admin = needsAdmin ? await this.isAdmin() : false

    if (isPreview && !admin) return { kind: 'notFound' }

    if (!isYearbookOpen(today, admin)) {
      const name = await this.repo.getMemberName(targetId)
      return name === null ? { kind: 'notFound' } : { kind: 'sealed', name, daysLeft: daysUntilOpen(today) }
    }

    // 열린 뒤에는 이름과 나머지를 한 번에
    const [name, runs, comments, likes, reflection] = await Promise.all([
      this.repo.getMemberName(targetId),
      this.repo.listRunsFull(targetId, year),
      this.repo.listComments(targetId, year),
      this.repo.listLikes(targetId, year),
      this.repo.getReflection(targetId, year),
    ])
    if (name === null) return { kind: 'notFound' }

    return {
      kind: 'book',
      yearbook: buildYearbook({ memberId: targetId, memberName: name, runs, comments, likes }),
      previewOf: isPreview ? name : null,
      reflection,
      canWriteReflection: !isPreview && isReflectionEditable(today),
    }
  }
}
