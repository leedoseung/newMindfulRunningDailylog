// tests/unit/components/yearbook/paper-theme.test.ts
import { describe, it, expect } from 'vitest'
import { monthCountLabel, monthSpanLabel } from '@/presentation/components/yearbook/paper-theme'
import { YEARBOOK_MONTHS } from '@/domain/yearbook/open-date'

describe('month labels', () => {
  it('derive the cover copy from the configured months', () => {
    expect(monthSpanLabel(YEARBOOK_MONTHS)).toBe('2월 – 12월')
    expect(monthCountLabel(YEARBOOK_MONTHS)).toBe('열한 달')
    expect(monthCountLabel([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])).toBe('열두 달')
  })
})
