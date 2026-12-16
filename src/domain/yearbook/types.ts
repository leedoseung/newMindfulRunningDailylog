// src/domain/yearbook/types.ts
// 연말 일지 — 도메인·저장소·화면이 공유하는 타입.

export type QuotePick = { runLogId: string; quote: string }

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

/** text = 원문(표시용), quote = 한 문장으로 쓸 잘린 문장. */
export type QuoteCandidate = { text: string; quote: string }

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
