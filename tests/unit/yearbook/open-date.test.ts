// tests/unit/yearbook/open-date.test.ts
import { describe, it, expect } from 'vitest'
import { YEARBOOK_OPENS_AT_KST, isYearbookOpen, daysUntilOpen } from '@/domain/yearbook/open-date'

describe('yearbook open date', () => {
  it('opens on 2026-12-23 (KST)', () => {
    expect(YEARBOOK_OPENS_AT_KST).toBe('2026-12-23')
  })

  it('is closed before the open date and open from it', () => {
    expect(isYearbookOpen('2026-12-22', false)).toBe(false)
    expect(isYearbookOpen('2026-12-23', false)).toBe(true)
    expect(isYearbookOpen('2027-01-05', false)).toBe(true)
  })

  it('is always open for admins (preview)', () => {
    expect(isYearbookOpen('2026-12-16', true)).toBe(true)
  })

  it('counts days until open (0 once open)', () => {
    expect(daysUntilOpen('2026-12-16')).toBe(7)
    expect(daysUntilOpen('2026-12-22')).toBe(1)
    expect(daysUntilOpen('2026-12-23')).toBe(0)
    expect(daysUntilOpen('2027-01-01')).toBe(0)
  })
})

describe('showYearbookBanner', () => {
  it('shows from the open date through January to members who ran that year', async () => {
    const { showYearbookBanner } = await import('@/domain/yearbook/open-date')
    expect(showYearbookBanner('2026-12-22', true)).toBe(false)
    expect(showYearbookBanner('2026-12-23', true)).toBe(true)
    expect(showYearbookBanner('2027-01-31', true)).toBe(true)
    expect(showYearbookBanner('2027-02-01', true)).toBe(false)
    expect(showYearbookBanner('2026-12-28', false)).toBe(false)
  })
})

describe('showYearbookLink', () => {
  it('shows from the open date on (no end) to members who ran that year', async () => {
    const { showYearbookLink } = await import('@/domain/yearbook/open-date')
    expect(showYearbookLink('2026-12-22', true)).toBe(false)
    expect(showYearbookLink('2026-12-23', true)).toBe(true)
    expect(showYearbookLink('2027-06-01', true)).toBe(true)
    expect(showYearbookLink('2026-12-28', false)).toBe(false)
  })
})
