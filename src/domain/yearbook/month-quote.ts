// src/domain/yearbook/month-quote.ts
import type { QuoteCandidate, QuotePick, QuoteSource, ResolvedPhoto, ResolvedQuote, ManualQuote } from './types'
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

/** 첫 기록의 "첫 마음" 한 줄 — 달리기 전 생각 우선, 없으면 다음 후보, 그래도 없으면 제목. */
export function openingLine(run: QuoteSource): string {
  return quoteCandidates(run)[0]?.quote ?? run.title.trim()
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

export function resolveMonthQuote(manual: QuotePick | null, auto: QuotePick | null): ResolvedQuote {
  if (manual) return { source: 'manual', runLogId: manual.runLogId, quote: manual.quote }
  if (auto) return { source: 'auto', ...auto }
  return { source: 'none' }
}

/** 날짜(YYYY-MM-DD) 기준으로 2~12월 버킷. 빈 달도 빈 배열로 존재. */
export function groupRunsByMonth<R extends { date: string }>(runs: R[]): Map<number, R[]> {
  const out = new Map<number, R[]>()
  for (const m of YEARBOOK_MONTHS) out.set(m, [])
  for (const r of runs) out.get(Number(r.date.slice(5, 7)))?.push(r)
  return out
}

/** 2~12월 섹션 — 직접 고른 문장이 있으면 우선, 없으면 자동 후보. */
export function buildMonthSections<R extends QuoteSource>(runs: R[], manual: ManualQuote[]) {
  const byMonth = groupRunsByMonth(runs)
  const manualByMonth = new Map(manual.map(q => [q.month, q]))
  return YEARBOOK_MONTHS.map(month => {
    const monthRuns = byMonth.get(month) ?? []
    const autoQuote = pickAutoQuote(monthRuns)
    return {
      month,
      runs: monthRuns,
      autoQuote,
      quote: resolveMonthQuote(manualByMonth.get(month) ?? null, autoQuote),
    }
  })
}

/**
 * 이 달의 사진 — 직접 고른 일지의 사진 우선(사진이 사라졌으면 무시).
 * 자동: 한 문장을 가져온 일지의 사진 → 없으면 좋아요 가장 많은 사진.
 */
export function resolveMonthPhoto(
  runs: Array<Pick<QuoteSource, 'id' | 'photoUrl' | 'likeCount'>>,
  manualRunLogId: string | null,
  quoteRunLogId: string | null,
): ResolvedPhoto {
  const withPhoto = runs.filter(r => r.photoUrl.length > 0)
  const manual = withPhoto.find(r => r.id === manualRunLogId)
  if (manual) return { source: 'manual', runLogId: manual.id, url: manual.photoUrl }
  const auto = withPhoto.find(r => r.id === quoteRunLogId)
    ?? withPhoto.reduce<(typeof withPhoto)[number] | undefined>((best, r) => (!best || r.likeCount > best.likeCount ? r : best), undefined)
  return auto ? { source: 'auto', runLogId: auto.id, url: auto.photoUrl } : { source: 'none' }
}
