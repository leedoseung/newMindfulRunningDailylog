// src/infrastructure/supabase/yearbook-repository.ts
import type { SupabaseClient } from '@supabase/supabase-js'
import type { IYearbookPageRepository } from '@/domain/repositories/yearbook-repository'
import { isRecord } from '@/lib/utils'
import type {
  ManualPhoto, ManualQuote, QuoteSource, YearbookComment, YearbookLetter, YearbookLike, YearbookProgress, YearbookRunRow,
} from '@/domain/yearbook/types'

function isStr(v: unknown): v is string {
  return typeof v === 'string'
}

function toProgress(v: unknown): YearbookProgress {
  if (
    isRecord(v) &&
    typeof v.member_id === 'string' &&
    typeof v.name === 'string' &&
    typeof v.run_count === 'number' &&
    typeof v.has_letter === 'boolean' &&
    typeof v.manual_quote_count === 'number'
  ) {
    return {
      memberId: v.member_id,
      name: v.name,
      runCount: v.run_count,
      hasLetter: v.has_letter,
      manualQuoteCount: v.manual_quote_count,
    }
  }
  throw new Error('yearbook_progress: malformed row')
}

function toLetter(v: unknown): YearbookLetter {
  if (isRecord(v) && typeof v.body === 'string' && typeof v.updated_at === 'string') {
    return { body: v.body, updatedAt: v.updated_at }
  }
  throw new Error('yearbook_letters: malformed row')
}

function toQuote(v: unknown): ManualQuote {
  if (
    isRecord(v) &&
    typeof v.month === 'number' &&
    (typeof v.run_log_id === 'string' || v.run_log_id === null) &&
    typeof v.quote === 'string'
  ) {
    return { month: v.month, runLogId: v.run_log_id, quote: v.quote }
  }
  throw new Error('yearbook_month_quotes: malformed row')
}

function toRunDigest(v: unknown): QuoteSource {
  if (
    isRecord(v) && isStr(v.id) && isStr(v.date) && isStr(v.title)
    && isStr(v.thought_before) && isStr(v.thought_during) && isStr(v.thought_after)
  ) {
    return {
      id: v.id,
      date: v.date,
      title: v.title,
      thoughtBefore: v.thought_before,
      thoughtDuring: v.thought_during,
      thoughtAfter: v.thought_after,
      photoUrl: isStr(v.photo_url) ? v.photo_url : '',
      likeCount: embeddedCount(v.likes),
    }
  }
  throw new Error('run_logs: malformed row')
}

/** PostgREST `likes(count)` 형태 [{ count: n }] → n */
function embeddedCount(v: unknown): number {
  const first = Array.isArray(v) ? v[0] : undefined
  return isRecord(first) && typeof first.count === 'number' ? first.count : 0
}

function toRunFull(v: unknown): YearbookRunRow {
  if (
    isRecord(v) && isStr(v.id) && isStr(v.date) && isStr(v.title)
    && isStr(v.thought_before) && isStr(v.thought_during) && isStr(v.thought_after)
    && typeof v.duration_min === 'number'
  ) {
    return {
      id: v.id,
      date: v.date,
      title: v.title,
      thoughtBefore: v.thought_before,
      thoughtDuring: v.thought_during,
      thoughtAfter: v.thought_after,
      photoUrl: isStr(v.photo_url) ? v.photo_url : '',
      runTime: isStr(v.run_time) ? v.run_time : null,
      durationMin: v.duration_min,
      location: isStr(v.location) ? v.location : '',
    }
  }
  throw new Error('run_logs: malformed row')
}

/** 연간 조회 범위 'YYYY-01-01' ~ 'YYYY-12-31' */
function yearRange(year: number): [string, string] {
  return [`${year}-01-01`, `${year}-12-31`]
}

/** embed `members(name)` 은 객체(또는 드물게 배열)로 옴 */
function embeddedName(v: unknown): string {
  const m = Array.isArray(v) ? v[0] : v
  return isRecord(m) && isStr(m.name) ? m.name : ''
}

function toComment(v: unknown): YearbookComment {
  if (isRecord(v) && isStr(v.run_log_id) && isStr(v.member_id) && isStr(v.body) && isStr(v.created_at)) {
    return { runLogId: v.run_log_id, memberId: v.member_id, memberName: embeddedName(v.members), body: v.body, createdAt: v.created_at }
  }
  throw new Error('comments: malformed row')
}

function toLike(v: unknown): YearbookLike {
  if (isRecord(v) && isStr(v.run_log_id) && isStr(v.member_id)) {
    return { runLogId: v.run_log_id, memberId: v.member_id, memberName: embeddedName(v.members) }
  }
  throw new Error('likes: malformed row')
}

function toPhoto(v: unknown): ManualPhoto {
  if (isRecord(v) && typeof v.month === 'number' && isStr(v.run_log_id)) {
    return { month: v.month, runLogId: v.run_log_id }
  }
  throw new Error('yearbook_month_photos: malformed row')
}

function rows(data: unknown): unknown[] {
  return Array.isArray(data) ? data : []
}

/** 서버 전용 — service role client 로 생성할 것 (RLS 정책 없음). */
export class YearbookRepository implements IYearbookPageRepository {
  constructor(private supabase: SupabaseClient) {}

  async listProgress(year: number): Promise<YearbookProgress[]> {
    const { data, error } = await this.supabase.rpc('yearbook_progress', { p_year: year })
    if (error) throw new Error(`listProgress failed: ${error.message}`)
    return rows(data).map(toProgress)
  }

  async getLetter(memberId: string, year: number): Promise<YearbookLetter | null> {
    const { data, error } = await this.supabase
      .from('yearbook_letters')
      .select('body, updated_at')
      .eq('member_id', memberId)
      .eq('year', year)
      .maybeSingle()
    if (error) throw new Error(`getLetter failed: ${error.message}`)
    return data === null ? null : toLetter(data)
  }

  async upsertLetter(input: { memberId: string; year: number; body: string }): Promise<YearbookLetter> {
    const { data, error } = await this.supabase
      .from('yearbook_letters')
      .upsert(
        { member_id: input.memberId, year: input.year, body: input.body, updated_at: new Date().toISOString() },
        { onConflict: 'member_id,year' },
      )
      .select('body, updated_at')
      .single()
    if (error) throw new Error(`upsertLetter failed: ${error.message}`)
    return toLetter(data)
  }

  /** 멤버의 그 해 일지 — 날짜·작성 순. */
  private memberRuns(columns: string, memberId: string, year: number) {
    const [from, to] = yearRange(year)
    return this.supabase
      .from('run_logs')
      .select(columns)
      .eq('member_id', memberId)
      .gte('date', from)
      .lte('date', to)
      .order('date', { ascending: true })
      .order('created_at', { ascending: true })
  }

  /** comments/likes 중 이 멤버의 그 해 일지에 달린 것 — run_logs 조인으로 거름(일지 id 목록을 URL 에 싣지 않음). */
  private onMemberRuns(table: 'comments' | 'likes', columns: string, memberId: string, year: number) {
    const [from, to] = yearRange(year)
    return this.supabase
      .from(table)
      .select(`${columns}, members(name), run_logs!inner(member_id, date)`)
      .eq('run_logs.member_id', memberId)
      .gte('run_logs.date', from)
      .lte('run_logs.date', to)
  }

  /** 관리자 화면 전용 가벼운 조회 — 회원 join·댓글 수 없이 필요한 필드만. */
  async listRunDigests(memberId: string, year: number): Promise<QuoteSource[]> {
    const { data, error } = await this.memberRuns(
      'id, date, title, thought_before, thought_during, thought_after, photo_url, likes(count)', memberId, year)
    if (error) throw new Error(`listRunDigests failed: ${error.message}`)
    return rows(data).map(toRunDigest)
  }

  async listQuotes(memberId: string, year: number): Promise<ManualQuote[]> {
    const { data, error } = await this.supabase
      .from('yearbook_month_quotes')
      .select('month, run_log_id, quote')
      .eq('member_id', memberId)
      .eq('year', year)
      .order('month', { ascending: true })
    if (error) throw new Error(`listQuotes failed: ${error.message}`)
    return rows(data).map(toQuote)
  }

  async upsertQuote(input: {
    memberId: string; year: number; month: number; runLogId: string | null; quote: string
  }): Promise<void> {
    const { error } = await this.supabase
      .from('yearbook_month_quotes')
      .upsert(
        {
          member_id: input.memberId,
          year: input.year,
          month: input.month,
          run_log_id: input.runLogId,
          quote: input.quote,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'member_id,year,month' },
      )
    if (error) throw new Error(`upsertQuote failed: ${error.message}`)
  }

  async deleteQuote(input: { memberId: string; year: number; month: number }): Promise<void> {
    const { error } = await this.supabase
      .from('yearbook_month_quotes')
      .delete()
      .eq('member_id', input.memberId)
      .eq('year', input.year)
      .eq('month', input.month)
    if (error) throw new Error(`deleteQuote failed: ${error.message}`)
  }

  async listPhotos(memberId: string, year: number): Promise<ManualPhoto[]> {
    const { data, error } = await this.supabase
      .from('yearbook_month_photos')
      .select('month, run_log_id')
      .eq('member_id', memberId)
      .eq('year', year)
    if (error) throw new Error(`listPhotos failed: ${error.message}`)
    return rows(data).map(toPhoto)
  }

  async upsertPhoto(input: { memberId: string; year: number; month: number; runLogId: string }): Promise<void> {
    const { error } = await this.supabase
      .from('yearbook_month_photos')
      .upsert(
        {
          member_id: input.memberId,
          year: input.year,
          month: input.month,
          run_log_id: input.runLogId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'member_id,year,month' },
      )
    if (error) throw new Error(`upsertPhoto failed: ${error.message}`)
  }

  async deletePhoto(input: { memberId: string; year: number; month: number }): Promise<void> {
    const { error } = await this.supabase
      .from('yearbook_month_photos')
      .delete()
      .eq('member_id', input.memberId)
      .eq('year', input.year)
      .eq('month', input.month)
    if (error) throw new Error(`deletePhoto failed: ${error.message}`)
  }

  // ── 멤버 일지 페이지 (서버에서 본인 확인 후에만 호출) ──

  async getMemberName(memberId: string): Promise<string | null> {
    const { data, error } = await this.supabase.from('members').select('name').eq('id', memberId).maybeSingle()
    if (error) throw new Error(`getMemberName failed: ${error.message}`)
    return isRecord(data) && isStr(data.name) ? data.name : null
  }

  async listRunsFull(memberId: string, year: number): Promise<YearbookRunRow[]> {
    const { data, error } = await this.memberRuns(
      'id, date, title, thought_before, thought_during, thought_after, photo_url, run_time, duration_min, location',
      memberId, year)
    if (error) throw new Error(`listRunsFull failed: ${error.message}`)
    return rows(data).map(toRunFull)
  }

  async listComments(memberId: string, year: number): Promise<YearbookComment[]> {
    const { data, error } = await this.onMemberRuns('comments', 'run_log_id, member_id, body, created_at', memberId, year)
    if (error) throw new Error(`listComments failed: ${error.message}`)
    return rows(data).map(toComment)
  }

  async listLikes(memberId: string, year: number): Promise<YearbookLike[]> {
    const { data, error } = await this.onMemberRuns('likes', 'run_log_id, member_id', memberId, year)
    if (error) throw new Error(`listLikes failed: ${error.message}`)
    return rows(data).map(toLike)
  }
}
