// src/domain/yearbook/types.ts
// 연말 일지 — 저장소·API·관리자 화면이 공유하는 타입과 입력 제한.

export const LETTER_MAX_LEN = 5000
/** 운영자가 직접 쓰거나 고른 한 문장 상한 (자동 후보는 QUOTE_MAX_LEN 으로 더 짧게 자름). */
export const QUOTE_INPUT_MAX_LEN = 300

export type YearbookProgress = {
  memberId: string
  name: string
  runCount: number
  hasLetter: boolean
  manualQuoteCount: number
}

export type YearbookLetter = { body: string; updatedAt: string }

export type QuotePick = { runLogId: string | null; quote: string }

export type ManualQuote = QuotePick & { month: number }

export type ManualPhoto = { month: number; runLogId: string }

export type ResolvedQuote =
  | { source: 'manual' | 'auto'; runLogId: string | null; quote: string }
  | { source: 'none' }

/** 한 문장 고르기에 필요한 최소 일지 필드. RunLog 도 이 형태를 만족. */
export type QuoteSource = {
  id: string
  date: string
  title: string
  thoughtBefore: string
  thoughtDuring: string
  thoughtAfter: string
  photoUrl: string
  likeCount: number
}

/** text = 원문(표시용), quote = 한 문장으로 저장될 잘린 문장. */
export type QuoteCandidate = { text: string; quote: string }

export type AdminRun = {
  id: string
  date: string
  title: string
  photoUrl: string
  likeCount: number
  candidates: QuoteCandidate[]
}

export type AdminMonth = {
  month: number
  quote: ResolvedQuote
  /** "자동으로 되돌리기" 를 재조회 없이 반영하기 위한 자동 후보 */
  autoQuote: QuotePick | null
  /** 운영자가 직접 고른 사진의 일지 id. 화면에 보일 사진은 resolveMonthPhoto 로 계산. */
  manualPhotoRunLogId: string | null
  runs: AdminRun[]
}

export type MemberRef = { memberId: string; name: string }

export type AdminDetail = {
  member: MemberRef | null
  nav: { index: number; total: number; prev: MemberRef | null; next: MemberRef | null }
  letter: YearbookLetter | null
  summary: { totalRuns: number; firstLine: string | null; firstDate: string | null }
  months: AdminMonth[]
}

export type ResolvedPhoto =
  | { source: 'manual' | 'auto'; runLogId: string; url: string }
  | { source: 'none' }

/** DB 에서 읽은 일지 원문 + 메타 (좋아요/댓글 수는 목록으로 따로 받아 buildYearbook 에서 셈). */
export type YearbookRunRow = Omit<QuoteSource, 'likeCount'> & {
  runTime: string | null
  durationMin: number
  location: string
}

/** 멤버 일지 페이지용 일지 — 원문 전체 + 메타 + 수. */
export type YearbookRun = YearbookRunRow & { likeCount: number; commentCount: number }

export type YearbookComment = {
  runLogId: string
  memberId: string
  memberName: string
  body: string
  createdAt: string
}

export type YearbookLike = { runLogId: string; memberId: string; memberName: string }
