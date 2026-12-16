// src/domain/yearbook/reflection.ts
// 멤버가 일지 마지막 장에서 남기는 1년 회고 + 운영자(개발자)에게 한마디.
import { isRecord } from '@/lib/utils'
import { YEARBOOK_BANNER_UNTIL_KST, isYearbookOpen } from './open-date'

export const REFLECTION_QUESTIONS = [
  { id: 'meaning', text: '올해 달리기는 나에게 어떤 의미였나요?' },
  { id: 'moment', text: '가장 기억에 남는 달리기는 언제였나요? 그때 어떤 기분이었나요?' },
  { id: 'next', text: '2027년의 나에게 한마디' },
] as const

export const ANSWER_MAX_LEN = 1000
export const NOTE_MAX_LEN = 300

export type ReflectionAnswers = Partial<Record<string, string>>

export type Reflection = { answers: ReflectionAnswers; noteToAdmin: string | null }

/** 관리자 "받은 한마디" 화면용 — 멤버별 회고 여부와 한마디. */
export type YearbookProgress = {
  memberId: string
  name: string
  runCount: number
  noteToAdmin: string | null
  /** 회고를 남긴(마지막으로 고친) 시각 — null 이면 아직 안 씀 */
  reflectedAt: string | null
}

export type ReflectionValidation =
  | { ok: true; value: Reflection }
  | { ok: false; error: 'INVALID' | 'EMPTY' | 'TOO_LONG' }

const QUESTION_IDS: ReadonlySet<string> = new Set(REFLECTION_QUESTIONS.map(q => q.id))

/** 입력 검사 + 정리(trim, 빈 답·모르는 질문 제거). */
export function validateReflection(input: unknown): ReflectionValidation {
  if (!isRecord(input) || !isRecord(input.answers)) return { ok: false, error: 'INVALID' }
  const note = input.noteToAdmin
  if (!(note === null || note === undefined || typeof note === 'string')) return { ok: false, error: 'INVALID' }

  const answers: ReflectionAnswers = {}
  for (const [id, raw] of Object.entries(input.answers)) {
    if (typeof raw !== 'string') return { ok: false, error: 'INVALID' }
    if (!QUESTION_IDS.has(id)) continue
    const t = raw.trim()
    if (t.length > ANSWER_MAX_LEN) return { ok: false, error: 'TOO_LONG' }
    if (t) answers[id] = t
  }
  const noteTrim = typeof note === 'string' ? note.trim() : ''
  if (noteTrim.length > NOTE_MAX_LEN) return { ok: false, error: 'TOO_LONG' }
  if (Object.keys(answers).length === 0 && !noteTrim) return { ok: false, error: 'EMPTY' }

  return { ok: true, value: { answers, noteToAdmin: noteTrim || null } }
}

/** 공개일부터 배너 기간(1월 말)까지 쓰고 고칠 수 있음. */
export function isReflectionEditable(todayKst: string): boolean {
  return isYearbookOpen(todayKst, false) && todayKst <= YEARBOOK_BANNER_UNTIL_KST
}
