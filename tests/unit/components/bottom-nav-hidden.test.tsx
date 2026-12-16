// tests/unit/components/bottom-nav-hidden.test.tsx
import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import { BottomNav } from '@/presentation/components/layout/bottom-nav'

let pathname = '/'
vi.mock('next/navigation', () => ({ usePathname: () => pathname }))

describe('BottomNav hidden paths', () => {
  it('is hidden on the full-screen yearbook (fixed reflection save bar)', () => {
    pathname = '/yearbook/2026'
    const { container } = render(<BottomNav />)
    expect(container).toBeEmptyDOMElement()
  })

  it('still shows on the admin notes page', () => {
    pathname = '/admin/yearbook'
    const { container } = render(<BottomNav />)
    expect(container).not.toBeEmptyDOMElement()
  })
})
