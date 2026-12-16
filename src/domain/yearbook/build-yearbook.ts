// src/domain/yearbook/build-yearbook.ts
// 멤버에게 보여줄 연말 일지 전체를 조립 (순수 함수).
import { buildMonthSections, quoteCandidates, resolveMonthPhoto } from './month-quote'
import type {
  ManualPhoto, ManualQuote, ResolvedPhoto, ResolvedQuote,
  YearbookComment, YearbookLetter, YearbookLike, YearbookRun, YearbookRunRow,
} from './types'

const COMMENTS_PER_RUN = 3
const MAX_SUPPORTERS = 8

export type YearbookInput = {
  memberId: string
  memberName: string
  runs: YearbookRunRow[]
  quotes: ManualQuote[]
  photos: ManualPhoto[]
  comments: YearbookComment[]
  likes: YearbookLike[]
  letter: YearbookLetter | null
}

export type YearbookEntry = YearbookRun & { comments: YearbookComment[]; moreComments: number }

export type YearbookMonth = {
  month: number
  photo: ResolvedPhoto
  quote: ResolvedQuote
  runs: YearbookEntry[]
}

export type Yearbook = {
  name: string
  totalRuns: number
  opening: YearbookRun | null
  bookends: { first: { date: string; text: string }; last: { date: string; text: string } } | null
  months: YearbookMonth[]
  supporters: Array<{ name: string; count: number }>
  letter: string | null
}

/** 첫 기록은 "달리기 전" 마음, 마지막 기록은 "달린 후" 마음을 우선. */
function firstThought(run: YearbookRun): string | null {
  return quoteCandidates(run)[0]?.quote ?? null
}
function lastThought(run: YearbookRun): string | null {
  return quoteCandidates(run).at(-1)?.quote ?? null
}

function rankSupporters(memberId: string, comments: YearbookComment[], likes: YearbookLike[]) {
  const tally = new Map<string, { name: string; count: number }>()
  for (const x of [...comments, ...likes]) {
    if (x.memberId === memberId) continue
    const cur = tally.get(x.memberId) ?? { name: x.memberName, count: 0 }
    cur.count++
    tally.set(x.memberId, cur)
  }
  return [...tally.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ko'))
    .slice(0, MAX_SUPPORTERS)
}

function countBy(items: Array<{ runLogId: string }>): Map<string, number> {
  const out = new Map<string, number>()
  for (const x of items) out.set(x.runLogId, (out.get(x.runLogId) ?? 0) + 1)
  return out
}

export function buildYearbook(input: YearbookInput): Yearbook {
  const likeCounts = countBy(input.likes)
  const commentCounts = countBy(input.comments)
  const runs: YearbookRun[] = input.runs.map(r => ({
    ...r,
    likeCount: likeCounts.get(r.id) ?? 0,
    commentCount: commentCounts.get(r.id) ?? 0,
  }))

  const commentsByRun = new Map<string, YearbookComment[]>()
  for (const c of input.comments) {
    if (c.memberId === input.memberId) continue // 본인 답글은 일지에서 생략
    const list = commentsByRun.get(c.runLogId) ?? []
    list.push(c)
    commentsByRun.set(c.runLogId, list)
  }
  const photoByMonth = new Map(input.photos.map(p => [p.month, p.runLogId]))

  const months = buildMonthSections(runs, input.quotes).map(s => ({
    month: s.month,
    quote: s.quote,
    photo: resolveMonthPhoto(s.runs, photoByMonth.get(s.month) ?? null, s.quote.source === 'none' ? null : s.quote.runLogId),
    runs: s.runs.map(r => {
      const all = (commentsByRun.get(r.id) ?? []).slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      return { ...r, comments: all.slice(0, COMMENTS_PER_RUN), moreComments: Math.max(0, all.length - COMMENTS_PER_RUN) }
    }),
  }))

  const first = runs[0]
  const last = runs.at(-1)
  const firstText = first ? firstThought(first) : null
  const lastText = last ? lastThought(last) : null
  const bookends = runs.length >= 2 && first && last && firstText && lastText
    ? { first: { date: first.date, text: firstText }, last: { date: last.date, text: lastText } }
    : null


  return {
    name: input.memberName,
    totalRuns: runs.length,
    opening: first ?? null,
    bookends,
    months,
    supporters: rankSupporters(input.memberId, input.comments, input.likes),
    letter: input.letter && input.letter.body.trim() ? input.letter.body : null,
  }
}
