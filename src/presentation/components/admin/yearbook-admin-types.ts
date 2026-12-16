// src/presentation/components/admin/yearbook-admin-types.ts
// /api/admin/yearbook 응답 런타임 가드 (fetch JSON 은 unknown 으로 받고 좁힘) + 공용 fetch.
import { isRecord } from '@/lib/utils'
import type {
  AdminDetail, AdminMonth, AdminRun, MemberRef, QuoteCandidate, QuotePick,
  ResolvedQuote, YearbookLetter, YearbookProgress,
} from '@/domain/yearbook/types'

const str = (v: unknown): v is string => typeof v === 'string'
const num = (v: unknown): v is number => typeof v === 'number'
const strOrNull = (v: unknown): v is string | null => v === null || str(v)

function isProgress(v: unknown): v is YearbookProgress {
  return isRecord(v) && str(v.memberId) && str(v.name) && num(v.runCount)
    && typeof v.hasLetter === 'boolean' && num(v.manualQuoteCount)
}

export function isLetter(v: unknown): v is YearbookLetter {
  return isRecord(v) && str(v.body) && str(v.updatedAt)
}

function isPick(v: unknown): v is QuotePick {
  return isRecord(v) && str(v.quote) && strOrNull(v.runLogId)
}

function isQuote(v: unknown): v is ResolvedQuote {
  if (!isRecord(v)) return false
  if (v.source === 'none') return true
  return (v.source === 'manual' || v.source === 'auto') && isPick(v)
}

function isCandidate(v: unknown): v is QuoteCandidate {
  return isRecord(v) && str(v.text) && str(v.quote)
}

function isRun(v: unknown): v is AdminRun {
  return isRecord(v) && str(v.id) && str(v.date) && str(v.title) && str(v.photoUrl)
    && num(v.likeCount) && Array.isArray(v.candidates) && v.candidates.every(isCandidate)
}

function isMonth(v: unknown): v is AdminMonth {
  return isRecord(v) && num(v.month) && isQuote(v.quote)
    && (v.autoQuote === null || isPick(v.autoQuote))
    && strOrNull(v.manualPhotoRunLogId)
    && Array.isArray(v.runs) && v.runs.every(isRun)
}

function isRefOrNull(v: unknown): v is MemberRef | null {
  return v === null || (isRecord(v) && str(v.memberId) && str(v.name))
}

function isDetail(v: unknown): v is AdminDetail {
  if (!isRecord(v) || !isRefOrNull(v.member)) return false
  const { nav, summary } = v
  return isRecord(nav) && num(nav.index) && num(nav.total) && isRefOrNull(nav.prev) && isRefOrNull(nav.next)
    && (v.letter === null || isLetter(v.letter))
    && isRecord(summary) && num(summary.totalRuns) && strOrNull(summary.firstLine) && strOrNull(summary.firstDate)
    && Array.isArray(v.months) && v.months.every(isMonth)
}

export function errorOf(v: unknown): string {
  return isRecord(v) && str(v.error) ? v.error : '알 수 없는 오류'
}

export function failMessage(err: unknown): string {
  return `저장 실패: ${err instanceof Error ? err.message : String(err)}`
}

type Result<T> = { ok: true; data: T } | { ok: false; error: string }

async function getJson<T>(url: string, pick: (body: unknown) => T | null): Promise<Result<T>> {
  const res = await fetch(url)
  const body: unknown = await res.json()
  const data = res.ok ? pick(body) : null
  return data === null ? { ok: false, error: errorOf(body) } : { ok: true, data }
}

export function fetchProgress(year: number): Promise<Result<YearbookProgress[]>> {
  return getJson(`/api/admin/yearbook?year=${year}`, b =>
    isRecord(b) && Array.isArray(b.members) && b.members.every(isProgress) ? b.members : null)
}

export function fetchDetail(year: number, memberId: string): Promise<Result<AdminDetail>> {
  return getJson(`/api/admin/yearbook?year=${year}&memberId=${encodeURIComponent(memberId)}`, b =>
    isDetail(b) ? b : null)
}
