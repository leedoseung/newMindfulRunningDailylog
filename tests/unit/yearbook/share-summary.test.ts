// tests/unit/yearbook/share-summary.test.ts
import { describe, it, expect } from 'vitest'
import { buildShareBase, shareQuote } from '@/domain/yearbook/share-summary'
import { buildYearbook } from '@/domain/yearbook/build-yearbook'
import type { YearbookRunRow } from '@/domain/yearbook/types'

function run(over: Partial<YearbookRunRow>): YearbookRunRow {
  return {
    id: 'r', date: '2026-03-01', title: '', thoughtBefore: '', thoughtDuring: '', thoughtAfter: '',
    photoUrl: '', runTime: null, durationMin: 30, location: '', ...over,
  }
}

const yb = buildYearbook({
  memberId: 'me',
  memberName: '가람',
  runs: [
    run({ id: 'a', date: '2026-03-02', durationMin: 40, thoughtAfter: '봄' }),
    run({ id: 'b', date: '2026-07-01', durationMin: 50, photoUrl: 'https://p/b', thoughtAfter: '여름' }),
    run({ id: 'c', date: '2026-07-03', durationMin: 30, photoUrl: 'https://p/c' }),
    run({ id: 'd', date: '2026-12-01', durationMin: 60, photoUrl: 'https://p/d', thoughtAfter: '겨울' }),
  ],
  comments: [],
  likes: [],
})

describe('buildShareBase', () => {
  it('sums runs and hours, finds the busiest month and counts every month', () => {
    const s = buildShareBase(yb, 2026)
    expect(s).toMatchObject({ name: '가람', year: 2026, totalRuns: 4, totalHours: 3 })
    expect(s.topMonth).toEqual({ month: 7, count: 2 })
    expect(s.monthCounts).toHaveLength(11)
    expect(s.monthCounts.find(m => m.month === 7)?.count).toBe(2)
    expect(s.monthCounts.find(m => m.month === 5)?.count).toBe(0)
  })

  it('offers month cover photos first, then other photos, without duplicates', () => {
    const s = buildShareBase(yb, 2026)
    expect(s.photos[0]).toBe('https://p/b')
    expect(s.photos).toContain('https://p/d')
    expect(s.photos).toContain('https://p/c')
    expect(new Set(s.photos).size).toBe(s.photos.length)
  })

  it('rounds hours to one decimal under 10h and has no top month without runs', () => {
    const empty = buildYearbook({ memberId: 'me', memberName: '가람', runs: [], comments: [], likes: [] })
    expect(buildShareBase(empty, 2026)).toMatchObject({ totalRuns: 0, totalHours: 0, topMonth: null, photos: [] })
    const short = buildYearbook({ memberId: 'me', memberName: '가람', runs: [run({ durationMin: 95 })], comments: [], likes: [] })
    expect(buildShareBase(short, 2026).totalHours).toBe(1.6)
  })
})

describe('shareQuote', () => {
  it('uses the "meaning" answer, falling back to moment then next', () => {
    expect(shareQuote({ answers: { meaning: '숨', moment: '첫 10km' }, noteToAdmin: null })).toBe('숨')
    expect(shareQuote({ answers: { moment: '첫 10km', next: '계속' }, noteToAdmin: null })).toBe('첫 10km')
    expect(shareQuote({ answers: { next: '계속' }, noteToAdmin: null })).toBe('계속')
  })

  it('never uses the note to the admin, and is null without a reflection', () => {
    expect(shareQuote({ answers: {}, noteToAdmin: '운영자님 감사' })).toBeNull()
    expect(shareQuote(null)).toBeNull()
  })

  it('trims long answers with an ellipsis', () => {
    const q = shareQuote({ answers: { meaning: '가'.repeat(200) }, noteToAdmin: null })
    expect(q?.length).toBeLessThanOrEqual(90)
    expect(q?.endsWith('…')).toBe(true)
  })
})
