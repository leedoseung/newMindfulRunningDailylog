// tests/unit/yearbook/reflection.test.ts
import { describe, it, expect } from 'vitest'
import {
  REFLECTION_QUESTIONS, ANSWER_MAX_LEN, NOTE_MAX_LEN,
  validateReflection, isReflectionEditable,
} from '@/domain/yearbook/reflection'

const ids = REFLECTION_QUESTIONS.map(q => q.id)

describe('REFLECTION_QUESTIONS', () => {
  it('has three questions with unique ids', () => {
    expect(REFLECTION_QUESTIONS).toHaveLength(3)
    expect(new Set(ids).size).toBe(3)
  })
})

describe('validateReflection', () => {
  it('accepts a partial answer set and trims everything', () => {
    const r = validateReflection({ answers: { [ids[0]!]: '  의미 있었다  ' }, noteToAdmin: '  고마워요 ' })
    expect(r).toEqual({ ok: true, value: { answers: { [ids[0]!]: '의미 있었다' }, noteToAdmin: '고마워요' } })
  })

  it('drops empty answers and unknown question ids', () => {
    const r = validateReflection({ answers: { [ids[0]!]: 'a', [ids[1]!]: '   ', bogus: 'x' }, noteToAdmin: '' })
    expect(r).toEqual({ ok: true, value: { answers: { [ids[0]!]: 'a' }, noteToAdmin: null } })
  })

  it('accepts a note only (answers all empty) — still something to keep', () => {
    expect(validateReflection({ answers: {}, noteToAdmin: '한마디' }).ok).toBe(true)
  })

  it('rejects when everything is empty', () => {
    expect(validateReflection({ answers: { [ids[0]!]: ' ' }, noteToAdmin: ' ' })).toEqual({ ok: false, error: 'EMPTY' })
  })

  it('rejects over-long answers or note', () => {
    expect(validateReflection({ answers: { [ids[0]!]: 'x'.repeat(ANSWER_MAX_LEN + 1) }, noteToAdmin: null }))
      .toEqual({ ok: false, error: 'TOO_LONG' })
    expect(validateReflection({ answers: {}, noteToAdmin: 'x'.repeat(NOTE_MAX_LEN + 1) }))
      .toEqual({ ok: false, error: 'TOO_LONG' })
  })

  it('rejects malformed input', () => {
    expect(validateReflection(null)).toEqual({ ok: false, error: 'INVALID' })
    expect(validateReflection({ answers: { [ids[0]!]: 3 }, noteToAdmin: null })).toEqual({ ok: false, error: 'INVALID' })
    expect(validateReflection({ answers: [], noteToAdmin: null })).toEqual({ ok: false, error: 'INVALID' })
  })
})

describe('isReflectionEditable', () => {
  it('is editable from the open date through the banner period', () => {
    expect(isReflectionEditable('2026-12-22')).toBe(false)
    expect(isReflectionEditable('2026-12-23')).toBe(true)
    expect(isReflectionEditable('2027-01-31')).toBe(true)
    expect(isReflectionEditable('2027-02-01')).toBe(false)
  })
})
