// tests/unit/yearbook/build-yearbook.test.ts
import { describe, it, expect } from 'vitest'
import { buildYearbook, type YearbookInput } from '@/domain/yearbook/build-yearbook'
import type { YearbookRunRow } from '@/domain/yearbook/types'

function run(over: Partial<YearbookRunRow>): YearbookRunRow {
  return {
    id: 'r', date: '2026-03-01', title: 't', thoughtBefore: '', thoughtDuring: '', thoughtAfter: '',
    photoUrl: '', runTime: null, durationMin: 30, location: '', ...over,
  }
}

const like = (runLogId: string, memberId: string) => ({ runLogId, memberId, memberName: memberId })

function input(over: Partial<YearbookInput>): YearbookInput {
  return {
    memberId: 'me', memberName: '가람', runs: [], comments: [], likes: [], ...over,
  }
}

describe('buildYearbook', () => {
  it('handles a member with no runs', () => {
    const y = buildYearbook(input({}))
    expect(y.totalRuns).toBe(0)
    expect(y.opening).toBeNull()
    expect(y.bookends).toBeNull()
    expect(y.months).toHaveLength(11)
    expect(y.months.every(m => m.runs.length === 0 && m.quote === null && m.photo === null)).toBe(true)
  })

  it('uses the first run as the opening and pairs first-before with last-after', () => {
    const y = buildYearbook(input({
      runs: [
        run({ id: 'a', date: '2026-02-01', thoughtBefore: '잘할 수 있을까', thoughtAfter: '힘들다' }),
        run({ id: 'b', date: '2026-12-10', thoughtBefore: '춥다', thoughtAfter: '내일도 달리자' }),
      ],
    }))
    expect(y.opening?.id).toBe('a')
    expect(y.bookends).toEqual({
      first: { date: '2026-02-01', text: '잘할 수 있을까' },
      last: { date: '2026-12-10', text: '내일도 달리자' },
    })
  })

  it('skips bookends when there is only one run', () => {
    expect(buildYearbook(input({ runs: [run({ thoughtBefore: 'x', thoughtAfter: 'y' })] })).bookends).toBeNull()
  })

  it('attaches up to 3 comments per run and counts the rest', () => {
    const comments = [1, 2, 3, 4, 5].map(i => ({
      runLogId: 'a', memberId: `f${i}`, memberName: `친구${i}`, body: `응원${i}`, createdAt: `2026-03-0${i}T00:00:00Z`,
    }))
    const y = buildYearbook(input({ runs: [run({ id: 'a' })], comments }))
    const r = y.months.find(m => m.month === 3)?.runs[0]
    expect(r?.comments.map(c => c.body)).toEqual(['응원1', '응원2', '응원3'])
    expect(r?.moreComments).toBe(2)
  })

  it('picks the month quote and photo automatically', () => {
    const y = buildYearbook(input({
      runs: [
        run({ id: 'a', photoUrl: 'https://p/a', thoughtAfter: '자동' }),
        run({ id: 'b', photoUrl: 'https://p/b', thoughtAfter: '다른' }),
      ],
      likes: [like('a', 'f1'), like('a', 'f2')],
    }))
    const m = y.months.find(x => x.month === 3)
    expect(m?.quote).toEqual({ runLogId: 'a', quote: '자동' })
    expect(m?.photo).toMatchObject({ id: 'a', photoUrl: 'https://p/a' })
  })

  it('ranks supporters by comments + likes, excluding the member themself', () => {
    const y = buildYearbook(input({
      runs: [run({ id: 'a' })],
      comments: [
        { runLogId: 'a', memberId: 'f1', memberName: '하나', body: 'x', createdAt: '' },
        { runLogId: 'a', memberId: 'me', memberName: '가람', body: 'self', createdAt: '' },
      ],
      likes: [
        { runLogId: 'a', memberId: 'f2', memberName: '둘' },
        { runLogId: 'a', memberId: 'f1', memberName: '하나' },
        { runLogId: 'a', memberId: 'me', memberName: '가람' },
      ],
    }))
    expect(y.supporters).toEqual([{ name: '하나', count: 2 }, { name: '둘', count: 1 }])
  })

  it('counts likes and comments per run from the fetched lists (self comments included)', () => {
    const y = buildYearbook(input({
      runs: [run({ id: 'a', thoughtAfter: '좋아요 많은 날' }), run({ id: 'b', thoughtAfter: '조용한 날, 더 긴 문장' })],
      likes: [like('a', 'f1'), like('a', 'f2')],
      comments: [
        { runLogId: 'a', memberId: 'f1', memberName: 'f1', body: 'x', createdAt: '1' },
        { runLogId: 'a', memberId: 'me', memberName: '가람', body: 'y', createdAt: '2' },
      ],
    }))
    const a = y.months.find(m => m.month === 3)?.runs.find(r => r.id === 'a')
    expect(a?.likeCount).toBe(2)
    expect(a?.commentCount).toBe(2)
    expect(a?.comments).toHaveLength(1)
    expect(y.months.find(m => m.month === 3)?.quote).toMatchObject({ runLogId: 'a' })
  })

  it('picks the most frequent place of the month (trimmed, ties → earliest seen)', () => {
    const y = buildYearbook(input({
      runs: [
        run({ id: 'a', location: '한강' }),
        run({ id: 'b', location: ' 오금천 ' }),
        run({ id: 'c', location: '오금천' }),
        run({ id: 'd', location: '' }),
        run({ id: 'e', date: '2026-04-01', location: '' }),
      ],
    }))
    expect(y.months.find(m => m.month === 3)?.topPlace).toBe('오금천')
    expect(y.months.find(m => m.month === 4)?.topPlace).toBeNull()
  })
})
