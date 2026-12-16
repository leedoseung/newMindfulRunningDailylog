// tests/unit/components/bottom-nav-hidden.test.tsx
import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import { BottomNav } from '@/presentation/components/layout/bottom-nav'

let pathname = '/'
vi.mock('next/navigation', () => ({ usePathname: () => pathname }))

describe('BottomNav hidden paths', () => {
  it.each(['/yearbook/2026', '/admin/yearbook/m1'])('is hidden on %s (full-screen book / fixed save bar)', p => {
    pathname = p
    const { container } = render(<BottomNav />)
    expect(container).toBeEmptyDOMElement()
  })

  it('still shows on the admin member list', () => {
    pathname = '/admin/yearbook'
    const { container } = render(<BottomNav />)
    expect(container).not.toBeEmptyDOMElement()
  })
})
