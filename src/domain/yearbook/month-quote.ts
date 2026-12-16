// src/domain/yearbook/month-quote.ts
import type { QuoteCandidate, QuotePick, QuoteSource } from './types'
import { YEARBOOK_MONTHS } from './open-date'

const QUOTE_MAX_LEN = 120

/** 문장 경계(. ! ? … 줄바꿈)에서 max 이내로 자르고, 경계가 없으면 강제로 자른 뒤 … 붙임. */
export function trimQuote(text: string, max: number = QUOTE_MAX_LEN): string {
  const s = text.trim()
  if (s.length <= max) return s
  const head = s.slice(0, max + 1)
  for (let i = head.length - 1; i > 0; i--) {
    const c = head[i]
    if (c === '\n') return s.slice(0, i).trim()
    if (c === '.' || c === '!' || c === '?' || c === '…') return s.slice(0, i + 1).trim()
  }
  return `${s.slice(0, max)}…`
}

/** 한 일지의 한 문장 후보 — 시간 순서(전 → 중 → 후), 빈 글 제외. */
export function quoteCandidates(run: QuoteSource): QuoteCandidate[] {
  return [run.thoughtBefore, run.thoughtDuring, run.thoughtAfter]
    .map(t => t.trim())
    .filter(t => t.length > 0)
    .map(text => ({ text, quote: trimQuote(text) }))
}

/** 좋아요 많은 기록 우선, 동점이면 문장이 긴 쪽. 기록마다 "달린 후 → 중 → 전" 순으로 대표 문장. */
export function pickAutoQuote(runs: QuoteSource[]): QuotePick | null {
  let best: { run: QuoteSource; c: QuoteCandidate } | null = null
  for (const run of runs) {
    const c = quoteCandidates(run).at(-1)
    if (!c) continue
    if (
      best === null ||
      run.likeCount > best.run.likeCount ||
      (run.likeCount === best.run.likeCount && c.text.length > best.c.text.length)
    ) {
      best = { run, c }
    }
  }
  return best ? { runLogId: best.run.id, quote: best.c.quote } : null
}

/** 날짜(YYYY-MM-DD) 기준으로 2~12월 버킷. 빈 달도 빈 배열로 존재. */
export function groupRunsByMonth<R extends { date: string }>(runs: R[]): Map<number, R[]> {
  const out = new Map<number, R[]>()
  for (const m of YEARBOOK_MONTHS) out.set(m, [])
  for (const r of runs) out.get(Number(r.date.slice(5, 7)))?.push(r)
  return out
}

/** 2~12월 섹션 — 달마다 자동으로 고른 한 문장. */
export function buildMonthSections<R extends QuoteSource>(runs: R[]) {
  const byMonth = groupRunsByMonth(runs)
  return YEARBOOK_MONTHS.map(month => {
    const monthRuns = byMonth.get(month) ?? []
    return { month, runs: monthRuns, quote: pickAutoQuote(monthRuns) }
  })
}

/** 이 달의 사진 — 한 문장을 가져온 일지의 사진 → 없으면 좋아요 가장 많은 사진. 사진이 있는 일지를 돌려줌. */
export function resolveMonthPhoto<R extends Pick<QuoteSource, 'id' | 'photoUrl' | 'likeCount'>>(
  runs: R[],
  quoteRunLogId: string | null,
): R | null {
  const withPhoto = runs.filter(r => r.photoUrl.length > 0)
  return withPhoto.find(r => r.id === quoteRunLogId)
    ?? withPhoto.reduce<R | null>((best, r) => (!best || r.likeCount > best.likeCount ? r : best), null)
}
