// tests/unit/yearbook/yearbook-today.test.ts
import { describe, it, expect, vi, afterEach } from 'vitest'
import { yearbookToday } from '@/lib/yearbook-today'
import { kstToday } from '@/lib/kst'

afterEach(() => vi.unstubAllEnvs())

describe('yearbookToday', () => {
  it('is the KST date by default', () => {
    expect(yearbookToday()).toBe(kstToday())
  })

  it('uses YEARBOOK_TODAY_OVERRIDE outside production (local check of open-day screens)', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('YEARBOOK_TODAY_OVERRIDE', '2026-12-28')
    expect(yearbookToday()).toBe('2026-12-28')
  })

  it('ignores the override in production and ignores malformed values', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('YEARBOOK_TODAY_OVERRIDE', '2026-12-28')
    expect(yearbookToday()).toBe(kstToday())
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('YEARBOOK_TODAY_OVERRIDE', 'tomorrow')
    expect(yearbookToday()).toBe(kstToday())
  })
})
