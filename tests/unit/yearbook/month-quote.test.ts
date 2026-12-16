// tests/unit/yearbook/month-quote.test.ts
import { describe, it, expect } from 'vitest'
import {
  pickAutoQuote,
  resolveMonthQuote,
  trimQuote,
  groupRunsByMonth,
  buildMonthSections,
  quoteCandidates,
  openingLine,
  resolveMonthPhoto,
} from '@/domain/yearbook/month-quote'
import { YEARBOOK_MONTHS } from '@/domain/yearbook/open-date'
import type { RunLog } from '@/domain/entities/run-log'

function mk(over: Partial<RunLog>): RunLog {
  return {
    id: 'r', memberId: 'm', memberName: 'd', memberAvatarUrl: '', memberInstaId: '',
    date: '2026-06-01', runTime: null, durationMin: 30, title: 't',
    thoughtBefore: '', thoughtDuring: '', thoughtAfter: '',
    location: '', photoUrl: '', rawPhotoUrl: null, createdAt: '',
    likeCount: 0, commentCount: 0, ...over,
  }
}

describe('YEARBOOK_MONTHS', () => {
  it('covers February through December', () => {
    expect(YEARBOOK_MONTHS).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  })
})

describe('pickAutoQuote', () => {
  it('returns null for no runs', () => {
    expect(pickAutoQuote([])).toBeNull()
  })

  it('returns null when every thought is blank', () => {
    expect(pickAutoQuote([mk({ thoughtAfter: '   ' })])).toBeNull()
  })

  it('prefers the run with the most likes', () => {
    const q = pickAutoQuote([
      mk({ id: 'a', likeCount: 1, thoughtAfter: '아주 길고 긴 문장이 여기에 있습니다 정말로' }),
      mk({ id: 'b', likeCount: 5, thoughtAfter: '짧은 글' }),
    ])
    expect(q).toEqual({ runLogId: 'b', quote: '짧은 글' })
  })

  it('breaks like ties by longer text', () => {
    const q = pickAutoQuote([
      mk({ id: 'a', likeCount: 2, thoughtAfter: '짧다' }),
      mk({ id: 'b', likeCount: 2, thoughtAfter: '조금 더 긴 문장' }),
    ])
    expect(q?.runLogId).toBe('b')
  })

  it('falls back after → during → before', () => {
    expect(pickAutoQuote([mk({ thoughtDuring: '중간', thoughtBefore: '전' })])?.quote).toBe('중간')
    expect(pickAutoQuote([mk({ thoughtBefore: '전' })])?.quote).toBe('전')
  })

  it('skips runs with no text even if they have more likes', () => {
    const q = pickAutoQuote([
      mk({ id: 'a', likeCount: 10 }),
      mk({ id: 'b', likeCount: 0, thoughtAfter: '남긴 글' }),
    ])
    expect(q?.runLogId).toBe('b')
  })
})

describe('trimQuote', () => {
  it('keeps short text as-is (trimmed)', () => {
    expect(trimQuote('  안녕  ')).toBe('안녕')
  })

  it('cuts long text at a sentence boundary within the limit', () => {
    const first = '가'.repeat(60) + '.'
    const text = `${first} ${'나'.repeat(100)}`
    expect(trimQuote(text, 120)).toBe(first)
  })

  it('hard-cuts with ellipsis when no sentence boundary fits', () => {
    const out = trimQuote('가'.repeat(200), 120)
    expect(out).toBe(`${'가'.repeat(120)}…`)
  })
})

describe('resolveMonthQuote', () => {
  it('uses manual when present', () => {
    expect(resolveMonthQuote({ runLogId: null, quote: '직접' }, { runLogId: 'a', quote: '자동' }))
      .toEqual({ source: 'manual', runLogId: null, quote: '직접' })
  })

  it('uses auto when no manual', () => {
    expect(resolveMonthQuote(null, { runLogId: 'a', quote: '자동' }))
      .toEqual({ source: 'auto', runLogId: 'a', quote: '자동' })
  })

  it('returns none when neither', () => {
    expect(resolveMonthQuote(null, null)).toEqual({ source: 'none' })
  })
})

describe('groupRunsByMonth', () => {
  it('buckets runs into months 2..12 and ignores January', () => {
    const g = groupRunsByMonth([
      mk({ id: 'j', date: '2026-01-10' }),
      mk({ id: 'f', date: '2026-02-03' }),
      mk({ id: 'd', date: '2026-12-31' }),
    ])
    expect(g.get(2)?.map(r => r.id)).toEqual(['f'])
    expect(g.get(12)?.map(r => r.id)).toEqual(['d'])
    expect(g.has(1)).toBe(false)
    expect(g.get(5)).toEqual([])
  })
})

describe('buildMonthSections', () => {
  it('builds one section per month 2..12 with manual overriding auto', () => {
    const sections = buildMonthSections(
      [
        mk({ id: 'a', date: '2026-03-02', thoughtAfter: '삼월 자동' }),
        mk({ id: 'b', date: '2026-04-05', thoughtAfter: '사월 자동' }),
      ],
      [{ month: 4, runLogId: null, quote: '사월 직접' }],
    )
    expect(sections.map(s => s.month)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(sections[0]).toEqual({ month: 2, runs: [], autoQuote: null, quote: { source: 'none' } })
    expect(sections[1]?.quote).toEqual({ source: 'auto', runLogId: 'a', quote: '삼월 자동' })
    expect(sections[2]?.quote).toEqual({ source: 'manual', runLogId: null, quote: '사월 직접' })
    expect(sections[2]?.autoQuote).toEqual({ runLogId: 'b', quote: '사월 자동' })
    expect(sections[2]?.runs.map(r => r.id)).toEqual(['b'])
  })
})

describe('quoteCandidates', () => {
  it('returns non-empty thoughts in before → during → after order with trimmed quotes', () => {
    const long = '가'.repeat(200)
    expect(quoteCandidates(mk({ thoughtBefore: ' 전 ', thoughtDuring: '', thoughtAfter: long }))).toEqual([
      { text: '전', quote: '전' },
      { text: long, quote: `${'가'.repeat(120)}…` },
    ])
  })
})

describe('openingLine', () => {
  it('prefers thoughtBefore, then other thoughts, then title', () => {
    expect(openingLine(mk({ thoughtBefore: '설렘', thoughtAfter: '후' }))).toBe('설렘')
    expect(openingLine(mk({ thoughtAfter: '후' }))).toBe('후')
    expect(openingLine(mk({ title: ' 첫 런 ' }))).toBe('첫 런')
  })
})

describe('resolveMonthPhoto', () => {
  const runs = [
    mk({ id: 'a', photoUrl: 'https://p/a.jpg', likeCount: 1 }),
    mk({ id: 'b', photoUrl: '', likeCount: 9 }),
    mk({ id: 'c', photoUrl: 'https://p/c.jpg', likeCount: 5 }),
  ]

  it('uses the manually chosen run photo', () => {
    expect(resolveMonthPhoto(runs, 'a', 'c')).toEqual({ source: 'manual', runLogId: 'a', url: 'https://p/a.jpg' })
  })

  it('falls back to auto when the chosen run has no photo anymore', () => {
    expect(resolveMonthPhoto(runs, 'b', null)).toEqual({ source: 'auto', runLogId: 'c', url: 'https://p/c.jpg' })
  })

  it('auto prefers the photo of the run the quote came from', () => {
    expect(resolveMonthPhoto(runs, null, 'a')).toEqual({ source: 'auto', runLogId: 'a', url: 'https://p/a.jpg' })
  })

  it('auto otherwise picks the most-liked run with a photo', () => {
    expect(resolveMonthPhoto(runs, null, 'b')).toEqual({ source: 'auto', runLogId: 'c', url: 'https://p/c.jpg' })
  })

  it('returns none when no run has a photo', () => {
    expect(resolveMonthPhoto([mk({ photoUrl: '' })], null, null)).toEqual({ source: 'none' })
  })
})
