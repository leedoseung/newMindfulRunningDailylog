// src/domain/yearbook/share-summary.ts
// 인스타 스토리 공유 카드에 들어갈 1년 결산 + 후기 한 문단 (순수 함수).
import type { Yearbook } from './build-yearbook'
import type { Reflection } from './reflection'

const QUOTE_MAX_LEN = 90
const MAX_PHOTOS = 12

export type ShareBase = {
  name: string
  year: number
  totalRuns: number
  /** 10시간 미만은 소수 한 자리, 이상은 정수 */
  totalHours: number
  topMonth: { month: number; count: number } | null
  monthCounts: Array<{ month: number; count: number }>
  /** 카드 배경으로 고를 수 있는 사진 — 달 표지 사진 먼저 */
  photos: string[]
}

function roundHours(minutes: number): number {
  const h = minutes / 60
  return h < 10 ? Math.round(h * 10) / 10 : Math.round(h)
}

export function buildShareBase(y: Yearbook, year: number): ShareBase {
  const runs = y.months.flatMap(m => m.runs)
  const monthCounts = y.months.map(m => ({ month: m.month, count: m.runs.length }))
  const topMonth = monthCounts.reduce<ShareBase['topMonth']>(
    (best, m) => (m.count > 0 && (best === null || m.count > best.count) ? m : best),
    null,
  )
  const photos = [
    ...y.months.map(m => m.photo?.photoUrl ?? ''),
    ...runs.map(r => r.photoUrl),
  ].filter((url, i, all) => url !== '' && all.indexOf(url) === i).slice(0, MAX_PHOTOS)

  return {
    name: y.name,
    year,
    totalRuns: runs.length,
    totalHours: roundHours(runs.reduce((sum, r) => sum + r.durationMin, 0)),
    topMonth,
    monthCounts,
    photos,
  }
}

/** 후기 = 회고 ① 올해의 의미 (없으면 ② → ③). 운영자에게 한마디는 절대 쓰지 않음. */
export function shareQuote(r: Reflection | null): string | null {
  if (!r) return null
  const text = (r.answers.meaning ?? r.answers.moment ?? r.answers.next ?? '').trim()
  if (!text) return null
  return text.length > QUOTE_MAX_LEN ? `${text.slice(0, QUOTE_MAX_LEN - 1)}…` : text
}
