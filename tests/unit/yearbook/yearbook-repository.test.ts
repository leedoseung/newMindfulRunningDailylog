// tests/unit/yearbook/yearbook-repository.test.ts
import { describe, it, expect, vi } from 'vitest'
import { YearbookRepository } from '@/infrastructure/supabase/yearbook-repository'

type Result = { data: unknown; error: { message: string } | null }

/** 체이닝 가능한 쿼리 빌더 mock. 마지막에 await 되면 result 반환. */
function chain(result: Result) {
  const calls: Array<[string, unknown[]]> = []
  const builder: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'gte', 'lte', 'order', 'upsert', 'delete']) {
    builder[m] = (...args: unknown[]) => { calls.push([m, args]); return builder }
  }
  builder.maybeSingle = () => { calls.push(['maybeSingle', []]); return Promise.resolve(result) }
  builder.single = () => { calls.push(['single', []]); return Promise.resolve(result) }
  builder.then = (resolve: (r: Result) => unknown) => Promise.resolve(result).then(resolve)
  return { builder, calls }
}

function client(result: Result) {
  const c = chain(result)
  const from = vi.fn().mockReturnValue(c.builder)
  const rpc = vi.fn().mockResolvedValue(result)
  return { from, rpc, calls: c.calls, supabase: { from, rpc } as never }
}

describe('YearbookRepository.listProgress', () => {
  it('calls yearbook_progress RPC and maps rows', async () => {
    const c = client({
      data: [
        { member_id: 'm1', name: '두승', run_count: 120, note_to_admin: '고마워요', reflected_at: 't' },
        { member_id: 'm2', name: '가람', run_count: 3, note_to_admin: null, reflected_at: null },
      ],
      error: null,
    })
    const out = await new YearbookRepository(c.supabase).listProgress(2026)
    expect(c.rpc).toHaveBeenCalledWith('yearbook_progress', { p_year: 2026 })
    expect(out).toEqual([
      { memberId: 'm1', name: '두승', runCount: 120, noteToAdmin: '고마워요', reflectedAt: 't' },
      { memberId: 'm2', name: '가람', runCount: 3, noteToAdmin: null, reflectedAt: null },
    ])
  })

  it('throws on malformed rows', async () => {
    const c = client({ data: [{ member_id: 1 }], error: null })
    await expect(new YearbookRepository(c.supabase).listProgress(2026)).rejects.toThrow(/malformed/)
  })

  it('throws on error', async () => {
    const c = client({ data: null, error: { message: 'x' } })
    await expect(new YearbookRepository(c.supabase).listProgress(2026)).rejects.toThrow('listProgress failed: x')
  })
})

describe('YearbookRepository reflections', () => {
  it('getReflection returns null when no row', async () => {
    const c = client({ data: null, error: null })
    expect(await new YearbookRepository(c.supabase).getReflection('m1', 2026)).toBeNull()
    expect(c.from).toHaveBeenCalledWith('yearbook_reflections')
    expect(c.calls).toContainEqual(['eq', ['member_id', 'm1']])
    expect(c.calls).toContainEqual(['eq', ['year', 2026]])
  })

  it('getReflection keeps only string answers', async () => {
    const c = client({ data: { answers: { meaning: '숨', moment: 3 }, note_to_admin: null }, error: null })
    expect(await new YearbookRepository(c.supabase).getReflection('m1', 2026))
      .toEqual({ answers: { meaning: '숨' }, noteToAdmin: null })
  })

  it('getReflection throws on malformed row and on error', async () => {
    await expect(new YearbookRepository(client({ data: { answers: [] }, error: null }).supabase).getReflection('m1', 2026))
      .rejects.toThrow(/malformed/)
    await expect(new YearbookRepository(client({ data: null, error: { message: 'x' } }).supabase).getReflection('m1', 2026))
      .rejects.toThrow('getReflection failed: x')
  })

  it('upsertReflection upserts on (member_id, year)', async () => {
    const c = client({ data: null, error: null })
    await new YearbookRepository(c.supabase).upsertReflection('m1', 2026, { answers: { meaning: '숨' }, noteToAdmin: '감사' })
    const up = c.calls.find(([m]) => m === 'upsert')
    expect(up?.[1][0]).toMatchObject({ member_id: 'm1', year: 2026, answers: { meaning: '숨' }, note_to_admin: '감사' })
    expect(up?.[1][1]).toEqual({ onConflict: 'member_id,year' })
  })

  it('upsertReflection throws on error', async () => {
    const c = client({ data: null, error: { message: 'x' } })
    await expect(new YearbookRepository(c.supabase).upsertReflection('m1', 2026, { answers: {}, noteToAdmin: 'a' }))
      .rejects.toThrow('upsertReflection failed: x')
  })
})

describe('YearbookRepository member yearbook reads', () => {
  it('listRunsFull maps full run fields', async () => {
    const c = client({
      data: [{
        id: 'r1', date: '2026-02-03', title: '첫 런', thought_before: '전', thought_during: '중', thought_after: '후',
        photo_url: 'https://p', run_time: '06:40', duration_min: 32, location: '한강',
      }],
      error: null,
    })
    const out = await new YearbookRepository(c.supabase).listRunsFull('m1', 2026)
    expect(c.from).toHaveBeenCalledWith('run_logs')
    expect(c.calls).toContainEqual(['gte', ['date', '2026-01-01']])
    expect(out).toEqual([{
      id: 'r1', date: '2026-02-03', title: '첫 런', thoughtBefore: '전', thoughtDuring: '중', thoughtAfter: '후',
      photoUrl: 'https://p', runTime: '06:40', durationMin: 32, location: '한강',
    }])
    const sel = c.calls.find(([m]) => m === 'select')
    expect(String(sel?.[1][0])).not.toMatch(/likes|comments/)
  })

  it('listComments filters by the run owner and year via join', async () => {
    const c = client({
      data: [{ run_log_id: 'r1', member_id: 'f1', body: '멋져요', created_at: 't', members: { name: '친구' } }],
      error: null,
    })
    const out = await new YearbookRepository(c.supabase).listComments('m1', 2026)
    expect(c.from).toHaveBeenCalledWith('comments')
    expect(c.calls).toContainEqual(['eq', ['run_logs.member_id', 'm1']])
    expect(c.calls).toContainEqual(['gte', ['run_logs.date', '2026-01-01']])
    expect(out).toEqual([{ runLogId: 'r1', memberId: 'f1', memberName: '친구', body: '멋져요', createdAt: 't' }])
  })

  it('listLikes maps liker names', async () => {
    const c = client({ data: [{ run_log_id: 'r1', member_id: 'f2', members: { name: '둘' } }], error: null })
    const out = await new YearbookRepository(c.supabase).listLikes('m1', 2026)
    expect(c.from).toHaveBeenCalledWith('likes')
    expect(out).toEqual([{ runLogId: 'r1', memberId: 'f2', memberName: '둘' }])
  })

  it('getMemberName returns the name or null', async () => {
    const c = client({ data: { name: '가람' }, error: null })
    expect(await new YearbookRepository(c.supabase).getMemberName('m1')).toBe('가람')
  })
})
