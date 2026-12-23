// src/domain/yearbook/open-date.ts
// 연말 일지 연도 설정 — 내년에는 이 파일의 상수만 바꾸면 됨.
// (supabase/functions/yearbook-open 과 cron SQL 은 Deno/SQL 이라 import 불가 → 같은 값을 직접 적음)

/** 이번 연말 일지 대상 연도. */
export const YEARBOOK_YEAR = 2026

/** 2026 데이터는 2월부터 존재 — 연간 일지는 2~12월. */
export const YEARBOOK_MONTHS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const

/** 멤버 공개일(KST). 원래 12/28 예정이었으나 12/23로 앞당김. 관리자는 미리보기를 위해 항상 열림. */
export const YEARBOOK_OPENS_AT_KST = '2026-12-23'

/** todayKst: 'YYYY-MM-DD' (src/lib/kst.ts kstToday()). ISO 날짜라 문자열 비교로 충분. */
export function isYearbookOpen(todayKst: string, isAdmin: boolean): boolean {
  return isAdmin || todayKst >= YEARBOOK_OPENS_AT_KST
}

export function daysUntilOpen(todayKst: string): number {
  const ms = Date.parse(`${YEARBOOK_OPENS_AT_KST}T00:00:00Z`) - Date.parse(`${todayKst}T00:00:00Z`)
  return Math.max(0, Math.round(ms / 86400000))
}

/** 홈 배너 노출 기간: 공개일 ~ 다음 해 1월 말. 그 해 기록이 있는 멤버만. */
export const YEARBOOK_BANNER_UNTIL_KST = '2027-01-31'

export function showYearbookBanner(todayKst: string, ranThisYear: boolean): boolean {
  return ranThisYear && isYearbookOpen(todayKst, false) && todayKst <= YEARBOOK_BANNER_UNTIL_KST
}

/** 프로필의 "나의 일지" 링크 — 공개일부터 계속(배너와 달리 끝이 없음), 그 해 일지를 쓴 멤버에게만. */
export function showYearbookLink(todayKst: string, ranThisYear: boolean): boolean {
  return ranThisYear && isYearbookOpen(todayKst, false)
}
