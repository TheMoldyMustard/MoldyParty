import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import SavedSessionManager from './SavedSessionManager'

describe('SavedSessionManager', () => {
  it('creates and continues sessions through callbacks without owning a game store', async () => {
    const user = userEvent.setup()
    const onCreate = vi.fn()
    const onContinue = vi.fn()

    const { rerender } = render(<SavedSessionManager
      gameName="Category Bomb"
      sessions={[]}
      onBack={vi.fn()}
      onCreate={onCreate}
      onContinue={onContinue}
      onRename={vi.fn()}
      onDelete={vi.fn()}
      renderStats={() => null}
    />)

    await user.click(screen.getByRole('button', { name: 'Create new session' }))
    await user.type(screen.getByLabelText('Session name'), 'Friday Crew')
    await user.click(screen.getByRole('button', { name: 'Set up session' }))
    expect(onCreate).toHaveBeenCalledWith('Friday Crew')

    rerender(<SavedSessionManager
      gameName="Category Bomb"
      sessions={[{
        id: 'session-1',
        name: 'Friday Crew',
        playerCount: 4,
        completedCount: 3,
        completedUnit: 'bomb',
        updatedAt: '2026-11-24T12:00:00.000Z',
      }]}
      onBack={vi.fn()}
      onCreate={onCreate}
      onContinue={onContinue}
      onRename={vi.fn()}
      onDelete={vi.fn()}
      renderStats={() => null}
    />)

    await user.click(screen.getByRole('button', { name: 'Continue Friday Crew' }))
    expect(onContinue).toHaveBeenCalledWith('session-1')
  })

  it('uses the shared score-sheet surfaces for every session state', async () => {
    const user = userEvent.setup()
    const props = {
      gameName: 'Category Bomb',
      onBack: vi.fn(),
      onCreate: vi.fn(),
      onContinue: vi.fn(),
      onRename: vi.fn(),
      onDelete: vi.fn(),
      renderStats: () => null,
    }
    const { rerender } = render(<SavedSessionManager {...props} sessions={[]} />)

    expect(screen.getByRole('main')).toHaveAttribute('data-surface', 'session-board')
    expect(screen.getByText(/no saved sessions yet/i)).toHaveAttribute('data-surface', 'empty-scorecard')
    await user.click(screen.getByRole('button', { name: 'Create new session' }))
    const createForm = screen.getByRole('form', { name: 'Create session' })
    expect(createForm).toHaveAttribute('data-surface', 'score-card')
    await user.click(within(createForm).getByRole('button', { name: 'Cancel' }))

    rerender(<SavedSessionManager {...props} notice="Recovered your saved group." sessions={[{
      id: 'session-1',
      name: 'Friday Crew',
      playerCount: 4,
      completedCount: 3,
      completedUnit: 'bomb',
      updatedAt: '2026-11-24T12:00:00.000Z',
    }]} />)

    expect(screen.getByRole('status')).toHaveAttribute('data-tone', 'notice')
    expect(screen.getByRole('article', { name: 'Friday Crew' })).toHaveAttribute('data-surface', 'score-card')

    await user.click(screen.getByRole('button', { name: 'Rename Friday Crew' }))
    expect(screen.getByRole('dialog', { name: 'Rename Friday Crew' })).toHaveAttribute('data-surface', 'modal-card')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    await user.click(screen.getByRole('button', { name: 'Delete Friday Crew' }))
    expect(screen.getByRole('dialog', { name: 'Delete Friday Crew?' })).toHaveAttribute('data-surface', 'modal-card')
  })
})
