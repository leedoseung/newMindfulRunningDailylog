// tests/unit/components/yearbook/yearbook-banner.test.tsx
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { YearbookBanner } from '@/presentation/components/home/yearbook-banner'

describe('<YearbookBanner>', () => {
  it('links to the member own yearbook with the run count', () => {
    render(<YearbookBanner year={2026} runCount={142} />)
    const link = screen.getByRole('link')
    expect(link).toHaveAttribute('href', '/yearbook/2026')
    expect(link).toHaveTextContent('2026 러닝 일지가 도착했어요')
    expect(link).toHaveTextContent('142편')
  })
})
