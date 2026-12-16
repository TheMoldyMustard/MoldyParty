import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import CategoryBombTimer from './CategoryBombTimer'

describe('Category Bomb timer display', () => {
  it('renders nothing in hidden mode', () => {
    const { container } = render(<CategoryBombTimer display="hidden" deadlineMs={61_000} startedAtMs={1_000} now={1_000} />)
    expect(container).toBeEmptyDOMElement()
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
  })

  it('shows ceiling whole seconds in number mode', () => {
    render(<CategoryBombTimer display="number" deadlineMs={61_000} startedAtMs={1_000} now={1_500} />)
    const timer = screen.getByRole('timer', { name: '60 seconds remaining' })
    expect(timer).toHaveTextContent('60')
    expect(timer).toHaveAttribute('data-surface', 'timer-token')
    expect(timer).toHaveAttribute('data-display', 'number')
    expect(timer).toHaveAttribute('data-state', 'steady')
  })

  it('shows accessible circle progress without visible digits', () => {
    const { container } = render(<CategoryBombTimer display="circle" deadlineMs={61_000} startedAtMs={1_000} now={31_000} />)
    expect(screen.getByRole('timer', { name: '30 seconds remaining' })).toBeInTheDocument()
    expect(screen.getByRole('timer')).toHaveAttribute('data-display', 'circle')
    expect(container.querySelector('.category-bomb-timer__number')).not.toBeInTheDocument()
    expect(container.querySelector('.category-bomb-timer__ring')).toHaveStyle({ '--timer-progress': '50%' })
  })

  it('shows one timer containing both the ring and number and reflects extensions', () => {
    const { container, rerender } = render(<CategoryBombTimer display="both" deadlineMs={61_000} startedAtMs={1_000} now={31_000} />)
    expect(screen.getAllByRole('timer')).toHaveLength(1)
    expect(screen.getByRole('timer')).toHaveAttribute('data-display', 'both')
    expect(screen.getByRole('timer')).toHaveTextContent('30')
    expect(container.querySelector('.category-bomb-timer__ring')).toHaveStyle({ '--timer-progress': '50%' })

    rerender(<CategoryBombTimer display="both" deadlineMs={66_000} startedAtMs={1_000} now={31_000} />)
    expect(screen.getByRole('timer', { name: '35 seconds remaining' })).toHaveTextContent('35')
    expect(container.querySelector('.category-bomb-timer__ring')).toHaveStyle({ '--timer-progress': '53.84615384615385%' })
  })

  it('labels the final ten seconds as urgent without relying on color', () => {
    render(<CategoryBombTimer display="number" deadlineMs={11_000} startedAtMs={1_000} now={2_000} />)
    expect(screen.getByRole('timer', { name: '9 seconds remaining' })).toHaveAttribute('data-state', 'urgent')
  })
})
