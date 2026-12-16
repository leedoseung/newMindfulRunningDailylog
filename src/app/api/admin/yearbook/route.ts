// src/app/api/admin/yearbook/route.ts
// 연말 일지 관리자 입력 — 운영자 편지 + 월별 "이 달의 한 문장".
import { NextResponse } from 'next/server'
import { adminGuardResponse } from '@/infrastructure/supabase/require-admin'
import { createAdminClient } from '@/infrastructure/supabase/admin-client'
import { YearbookRepository } from '@/infrastructure/supabase/yearbook-repository'
import { buildMonthSections, openingLine, quoteCandidates } from '@/domain/yearbook/month-quote'
import { LETTER_MAX_LEN, QUOTE_INPUT_MAX_LEN, type AdminDetail, type MemberRef } from '@/domain/yearbook/types'
import { isRecord } from '@/lib/utils'

type Body =
  | { op: 'setLetter'; memberId: string; year: number; body: string }
  | { op: 'setQuote'; memberId: string; year: number; month: number; runLogId: string | null; quote: string }
  | { op: 'resetQuote'; memberId: string; year: number; month: number }
  | { op: 'setPhoto'; memberId: string; year: number; month: number; runLogId: string }
  | { op: 'resetPhoto'; memberId: string; year: number; month: number }

function isYear(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 2024 && v <= 2100
}
function isMonth(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 12
}
function isNonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0
}

function isValid(b: unknown): b is Body {
  if (!isRecord(b) || !isNonEmpty(b.memberId) || !isYear(b.year)) return false
  switch (b.op) {
    case 'setLetter':
      return typeof b.body === 'string' && b.body.length <= LETTER_MAX_LEN
    case 'setQuote':
      return isMonth(b.month)
        && (typeof b.runLogId === 'string' || b.runLogId === null)
        && isNonEmpty(b.quote) && b.quote.trim().length <= QUOTE_INPUT_MAX_LEN
    case 'setPhoto':
      return isMonth(b.month) && isNonEmpty(b.runLogId)
    case 'resetQuote':
    case 'resetPhoto':
      return isMonth(b.month)
    default:
      return false
  }
}

function errorResponse(err: unknown): NextResponse {
  const msg = err instanceof Error ? err.message : String(err)
  return NextResponse.json({ error: msg }, { status: 500 })
}

const toRef = (p: { memberId: string; name: string } | undefined): MemberRef | null =>
  p ? { memberId: p.memberId, name: p.name } : null

export async function GET(req: Request) {
  const denied = await adminGuardResponse()
  if (denied) return denied

  const params = new URL(req.url).searchParams
  const year = Number(params.get('year'))
  if (!isYear(year)) return NextResponse.json({ error: 'INVALID_YEAR' }, { status: 400 })
  const memberId = params.get('memberId')

  const repo = new YearbookRepository(createAdminClient())

  try {
    if (!memberId) {
      return NextResponse.json({ members: await repo.listProgress(year) })
    }

    const [progress, letter, quotes, photos, runs] = await Promise.all([
      repo.listProgress(year),
      repo.getLetter(memberId, year),
      repo.listQuotes(memberId, year),
      repo.listPhotos(memberId, year),
      repo.listRunDigests(memberId, year),
    ])
    const photoByMonth = new Map(photos.map(p => [p.month, p.runLogId]))
    const index = progress.findIndex(p => p.memberId === memberId)
    const first = runs[0]

    const detail: AdminDetail = {
      member: toRef(progress[index]),
      nav: {
        index,
        total: progress.length,
        prev: index > 0 ? toRef(progress[index - 1]) : null,
        next: index >= 0 ? toRef(progress[index + 1]) : null,
      },
      letter,
      summary: {
        totalRuns: runs.length,
        firstDate: first?.date ?? null,
        firstLine: first ? openingLine(first) : null,
      },
      months: buildMonthSections(runs, quotes).map(s => ({
        month: s.month,
        quote: s.quote,
        autoQuote: s.autoQuote,
        manualPhotoRunLogId: photoByMonth.get(s.month) ?? null,
        runs: s.runs.map(r => ({
          id: r.id,
          date: r.date,
          title: r.title,
          photoUrl: r.photoUrl,
          likeCount: r.likeCount,
          candidates: quoteCandidates(r),
        })),
      })),
    }
    return NextResponse.json(detail)
  } catch (err) {
    return errorResponse(err)
  }
}

export async function POST(req: Request) {
  const denied = await adminGuardResponse()
  if (denied) return denied

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400 })
  }
  if (!isValid(body)) return NextResponse.json({ error: 'INVALID_BODY' }, { status: 400 })

  const repo = new YearbookRepository(createAdminClient())
  try {
    switch (body.op) {
      case 'setLetter': {
        const letter = await repo.upsertLetter({ memberId: body.memberId, year: body.year, body: body.body })
        return NextResponse.json({ letter })
      }
      case 'setQuote': {
        await repo.upsertQuote({
          memberId: body.memberId,
          year: body.year,
          month: body.month,
          runLogId: body.runLogId,
          quote: body.quote.trim(),
        })
        return NextResponse.json({ ok: true })
      }
      case 'setPhoto': {
        await repo.upsertPhoto({ memberId: body.memberId, year: body.year, month: body.month, runLogId: body.runLogId })
        return NextResponse.json({ ok: true })
      }
      case 'resetPhoto': {
        await repo.deletePhoto({ memberId: body.memberId, year: body.year, month: body.month })
        return NextResponse.json({ ok: true })
      }
      case 'resetQuote': {
        await repo.deleteQuote({ memberId: body.memberId, year: body.year, month: body.month })
        return NextResponse.json({ ok: true })
      }
    }
  } catch (err) {
    return errorResponse(err)
  }
}
