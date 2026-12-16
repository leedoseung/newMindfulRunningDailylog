// tests/unit/components/profile/yearbook-link.test.tsx
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { YearbookProfileLink } from '@/presentation/components/profile/yearbook-link'

describe('<YearbookProfileLink>', () => {
  it('links to the member own yearbook', () => {
    render(<YearbookProfileLink year={2026} runCount={142} />)
    const link = screen.getByRole('link', { name: /나의 2026 러닝 일지/ })
    expect(link).toHaveAttribute('href', '/yearbook/2026')
    expect(link).toHaveTextContent('142편')
  })
})
