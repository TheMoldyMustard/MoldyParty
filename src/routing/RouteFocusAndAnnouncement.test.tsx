import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import RouteFocusAndAnnouncement from './RouteFocusAndAnnouncement'

describe('RouteFocusAndAnnouncement', () => {
  it('sets a non-sensitive title and focuses the primary heading', () => {
    render(<MemoryRouter initialEntries={['/roulette']}>
      <RouteFocusAndAnnouncement />
      <main><h1 tabIndex={-1}>Name Roulette</h1></main>
    </MemoryRouter>)

    expect(document.title).toBe('Name Roulette · MoldyParty')
    const heading = screen.getByRole('heading', { name: 'Name Roulette' })
    expect(heading).toHaveFocus()
    expect(heading).toHaveAttribute('data-route-focus-target')
    expect(screen.getByText('Name Roulette page')).toHaveAttribute('aria-live', 'polite')
  })
})
