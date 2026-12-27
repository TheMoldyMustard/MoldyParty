import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App'
import { appStore } from '../../store/appStore'
import { categoryBombStore } from '../../store/categoryBombStore'
import CategoryBombGame from './CategoryBombGame'
import type { CategoryBombDeviceController } from './useCategoryBombDevices'

function names(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `Player ${index + 1}`)
}

function start(
  count: number,
  bonus?: { enabled: boolean; minMs: number; maxMs: number },
  timer?: { display: 'hidden' | 'number' | 'circle' | 'both'; minSeconds: number; maxSeconds: number },
) {
  categoryBombStore.getState().startSetup(names(count), 'fair-cycle', bonus, timer)
  categoryBombStore.getState().arm(Date.now())
}

describe('Category Bomb flow', () => {
  beforeEach(() => {
    localStorage.clear()
    categoryBombStore.setState({ round: null, sessionsById: {}, activeSessionId: null, pendingSessionName: null })
    appStore.setState({ activeGameId: null, recoveryNotice: '' })
  })

  afterEach(() => vi.useRealTimers())

  it('opens Category Bomb sessions from the home card', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Category Bomb', level: 2 })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /open category bomb/i }))
    expect(screen.getByRole('heading', { name: 'Category Bomb sessions' })).toBeInTheDocument()
  })

  it('confirms aborting an active bomb before discarding it', async () => {
    start(3)
    const onExit = vi.fn()
    const user = userEvent.setup()
    render(<CategoryBombGame onExit={onExit} onSetup={() => undefined} />)

    await user.click(screen.getByRole('button', { name: 'Abort game' }))
    expect(screen.getByRole('dialog', { name: 'Abort this game?' })).toBeInTheDocument()
    expect(categoryBombStore.getState().round?.phase).toBe('ACTIVE')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Abort game' }))

    expect(categoryBombStore.getState().round).toBeNull()
    expect(onExit).toHaveBeenCalledOnce()
  })

  it('keeps the category visible through a sounded three-second countdown before arming', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(1_000)
    categoryBombStore.getState().startSetup(names(3), 'fair-cycle')
    const category = categoryBombStore.getState().round!.categoryLabel
    const playCountdown = vi.fn<(second: number) => void>()
    const devices: CategoryBombDeviceController = {
      start: vi.fn(async () => undefined),
      playCountdown,
      playAccept: vi.fn(),
      playExplosion: vi.fn(),
      stop: vi.fn(async () => undefined),
    }
    render(<CategoryBombGame onExit={() => undefined} onSetup={() => undefined} deviceController={devices} />)

    fireEvent.click(screen.getByRole('button', { name: 'Arm bomb' }))
    await act(async () => undefined)

    expect(screen.getByRole('heading', { name: category })).toBeInTheDocument()
    expect(screen.getByRole('timer', { name: 'Game starts in 3 seconds' })).toHaveTextContent('3')
    expect(categoryBombStore.getState().round).toMatchObject({ phase: 'PLACEMENT', deadlineMs: null })
    expect(playCountdown).toHaveBeenCalledWith(3)

    act(() => vi.advanceTimersByTime(1_000))
    expect(screen.getByRole('timer', { name: 'Game starts in 2 seconds' })).toHaveTextContent('2')
    expect(playCountdown).toHaveBeenLastCalledWith(2)

    act(() => vi.advanceTimersByTime(1_000))
    expect(screen.getByRole('timer', { name: 'Game starts in 1 second' })).toHaveTextContent('1')
    act(() => vi.advanceTimersByTime(1_000))
    expect(categoryBombStore.getState().round).toMatchObject({ phase: 'ACTIVE' })
    expect(categoryBombStore.getState().round?.startedAtMs).not.toBeNull()
    expect(playCountdown).toHaveBeenLastCalledWith(1)
  })

  it('counts down again before a new bomb starts', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(1_000)
    start(3)
    categoryBombStore.getState().callFoul(categoryBombStore.getState().round!.actionToken, 1_100)
    const devices: CategoryBombDeviceController = {
      start: vi.fn(async () => undefined),
      playCountdown: vi.fn(),
      playAccept: vi.fn(),
      playExplosion: vi.fn(),
      stop: vi.fn(async () => undefined),
    }
    render(<CategoryBombGame onExit={() => undefined} onSetup={() => undefined} deviceController={devices} />)

    fireEvent.click(screen.getByRole('button', { name: 'New bomb' }))
    await act(async () => undefined)

    expect(screen.getByRole('timer', { name: 'Game starts in 3 seconds' })).toBeInTheDocument()
    expect(categoryBombStore.getState().round?.phase).not.toBe('ACTIVE')
    act(() => vi.advanceTimersByTime(1_000))
    act(() => vi.advanceTimersByTime(1_000))
    act(() => vi.advanceTimersByTime(1_000))
    expect(categoryBombStore.getState().round?.phase).toBe('ACTIVE')
  })

  it('renders radial players and passes without an award when the bonus is disabled', async () => {
    start(4)
    const deadline = categoryBombStore.getState().round!.deadlineMs
    const firstName = categoryBombStore.getState().round!.settings.players.find((player) => player.id === categoryBombStore.getState().round!.currentPlayerId)!.name
    const user = userEvent.setup()
    render(<CategoryBombGame onExit={() => undefined} onSetup={() => undefined} />)
    expect(screen.getByRole('main')).toHaveAttribute('data-surface', 'active-table')
    expect(screen.getByRole('main')).toHaveAttribute('data-mode', 'radial')
    expect(screen.getByRole('button', { name: 'Abort game' })).toBeVisible()
    expect(screen.getByRole('button', { name: new RegExp(`Accept ${firstName}`) })).toHaveAttribute('data-surface', 'bomb-token')
    expect(screen.getByTestId('category-bomb-arrow')).toBeInTheDocument()
    expect(screen.getAllByTestId('category-bomb-active-seat')).toHaveLength(4)
    expect(screen.getAllByTestId('category-bomb-active-seat').filter((seat) => seat.getAttribute('data-state') === 'active')).toHaveLength(1)
    expect(screen.getByRole('status')).toHaveTextContent(firstName)
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(String(categoryBombStore.getState().round!.deadlineMs))
    await user.click(screen.getByRole('button', { name: new RegExp(`Accept ${firstName}`) }))
    expect(screen.queryByText(/^\+/)).not.toBeInTheDocument()
    expect(categoryBombStore.getState().round?.deadlineMs).toBe(deadline)
    expect(screen.getByText(/'s turn$/)).not.toHaveTextContent(firstName)
  })

  it('shows and announces the incoming Category Shuffle category after a valid pass', async () => {
    const categoryPool = [
      { id: 'first', label: 'First category' },
      { id: 'second', label: 'Second category' },
    ]
    categoryBombStore.getState().startSetup(names(3), 'fair-cycle', { enabled: true, minMs: 500, maxMs: 500 }, undefined, categoryPool, {
      mode: 'always',
      chancePercent: 50,
    })
    categoryBombStore.setState((state) => ({
      round: state.round ? {
        ...state.round,
        categoryId: 'first',
        categoryLabel: 'First category',
        categoryHistory: [{ id: 'first', label: 'First category' }],
      } : null,
    }))
    categoryBombStore.getState().arm(Date.now())
    const currentPlayer = categoryBombStore.getState().round!.settings.players.find((player) => player.id === categoryBombStore.getState().round!.currentPlayerId)!
    const user = userEvent.setup()
    render(<CategoryBombGame onExit={() => undefined} onSetup={() => undefined} />)

    expect(screen.getByText('First category').closest('[data-category-id]')).toHaveAttribute('data-category-id', 'first')
    const categoryStatus = screen.getByRole('status', { name: 'Category change' })
    expect(categoryStatus).toBeEmptyDOMElement()
    await user.click(screen.getByRole('button', { name: `Accept ${currentPlayer.name}'s answer and pass` }))

    expect(screen.getByText('Second category').closest('[data-category-id]')).toHaveAttribute('data-category-id', 'second')
    expect(screen.getByText('+0.5s')).toBeVisible()
    expect(screen.getByRole('status', { name: 'Category change' })).toBe(categoryStatus)
    expect(categoryStatus).toHaveTextContent('Category changed to Second category')
    await act(async () => categoryBombStore.getState().callFoul(categoryBombStore.getState().round!.actionToken, Date.now()))
    expect(screen.getByText(/Final category:/)).toHaveTextContent('Final category: Second category')
  })

  it('expires on schedule when a category flash is still visible', () => {
    vi.useFakeTimers()
    vi.setSystemTime(1_000)
    categoryBombStore.getState().startSetup(
      names(3),
      'fair-cycle',
      undefined,
      { display: 'number', minSeconds: 1, maxSeconds: 1 },
      [{ id: 'first', label: 'First category' }, { id: 'second', label: 'Second category' }],
      { mode: 'always', chancePercent: 50 },
    )
    categoryBombStore.getState().arm(Date.now())
    render(<CategoryBombGame onExit={() => undefined} onSetup={() => undefined} />)

    act(() => vi.advanceTimersByTime(600))
    fireEvent.click(screen.getByRole('button', { name: /accept .* answer and pass/i }))
    expect(screen.getByText('New category')).toBeVisible()
    expect(screen.getByRole('timer')).toHaveAttribute('aria-label', '1 second remaining')

    act(() => vi.advanceTimersByTime(400))
    expect(screen.getByRole('heading', { name: /got exploded!/i })).toBeVisible()
    expect(screen.queryByText('New category')).not.toBeInTheDocument()
  })

  it('updates a visible timer from the deadline and reflects a pass-time extension', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(1_000)
    start(4, { enabled: true, minMs: 5_000, maxMs: 5_000 }, { display: 'both', minSeconds: 60, maxSeconds: 60 })
    render(<CategoryBombGame onExit={() => undefined} onSetup={() => undefined} />)
    expect(screen.getByRole('timer', { name: '60 seconds remaining' })).toBeInTheDocument()

    act(() => vi.advanceTimersByTime(1_000))
    expect(screen.getByRole('timer', { name: '59 seconds remaining' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /accept .* answer and pass/i }))
    expect(screen.getByRole('timer', { name: '64 seconds remaining' })).toBeInTheDocument()
  })

  it('shows the actual sampled bonus and the capped applied amount', async () => {
    const user = userEvent.setup()
    start(4, { enabled: true, minMs: 1_700, maxMs: 1_700 })
    const initialDeadline = categoryBombStore.getState().round!.deadlineMs!
    const { unmount } = render(<CategoryBombGame onExit={() => undefined} onSetup={() => undefined} />)
    await user.click(screen.getByRole('button', { name: /accept .* answer and pass/i }))
    expect(screen.getByText('+1.7s')).toHaveAttribute('data-surface', 'award-token')
    expect(categoryBombStore.getState().round?.deadlineMs).toBe(initialDeadline + 1_700)
    unmount()

    start(4, { enabled: true, minMs: 500, maxMs: 500 })
    categoryBombStore.setState((state) => ({
      round: state.round ? { ...state.round, extensionGrantedMs: 14_800 } : null,
    }))
    render(<CategoryBombGame onExit={() => undefined} onSetup={() => undefined} />)
    await user.click(screen.getByRole('button', { name: /accept .* answer and pass/i }))
    expect(screen.getByText('+0.2s')).toBeInTheDocument()
  })

  it('accepts only once when the bomb is double-clicked', async () => {
    start(4)
    const token = categoryBombStore.getState().round!.actionToken
    const user = userEvent.setup()
    render(<CategoryBombGame onExit={() => undefined} onSetup={() => undefined} />)
    await user.dblClick(screen.getByRole('button', { name: /accept .* answer and pass/i }))
    expect(categoryBombStore.getState().round?.actionToken).toBe(token + 1)
  })

  it('renders only the current name for thirteen players with no arrow or perimeter roster', () => {
    start(13)
    const currentName = categoryBombStore.getState().round!.settings.players.find((player) => player.id === categoryBombStore.getState().round!.currentPlayerId)!.name
    render(<CategoryBombGame onExit={() => undefined} onSetup={() => undefined} />)
    expect(screen.getByRole('main')).toHaveAttribute('data-mode', 'name-only')
    expect(screen.getByRole('heading', { name: currentName })).toBeInTheDocument()
    expect(screen.getByText('Pass to')).toBeInTheDocument()
    expect(screen.queryByTestId('category-bomb-arrow')).not.toBeInTheDocument()
    expect(screen.queryByTestId('category-bomb-active-seat')).not.toBeInTheDocument()
  })

  it('requires an uninterrupted hold for a foul and supports keyboard hold', () => {
    vi.useFakeTimers()
    start(3)
    const { unmount } = render(<CategoryBombGame onExit={() => undefined} onSetup={() => undefined} />)
    const foul = screen.getByRole('button', { name: /hold to explode/i })
    expect(foul).toHaveAttribute('data-state', 'idle')
    fireEvent.pointerDown(foul)
    expect(foul).toHaveAttribute('data-state', 'holding')
    act(() => vi.advanceTimersByTime(599))
    expect(categoryBombStore.getState().round?.phase).toBe('ACTIVE')
    fireEvent.pointerUp(foul)
    act(() => vi.advanceTimersByTime(1))
    expect(categoryBombStore.getState().round?.phase).toBe('ACTIVE')
    unmount()

    render(<CategoryBombGame onExit={() => undefined} onSetup={() => undefined} />)
    const keyboardFoul = screen.getByRole('button', { name: /hold to explode/i })
    fireEvent.keyDown(keyboardFoul, { key: ' ' })
    act(() => vi.advanceTimersByTime(600))
    expect(categoryBombStore.getState().round?.explosionReason).toBe('foul')
  })

  it('cancels a keyboard foul hold with Escape', () => {
    vi.useFakeTimers()
    start(3)
    render(<CategoryBombGame onExit={() => undefined} onSetup={() => undefined} />)
    const foul = screen.getByRole('button', { name: /hold to explode/i })
    fireEvent.keyDown(foul, { key: ' ' })
    fireEvent.keyDown(foul, { key: 'Escape' })
    act(() => vi.advanceTimersByTime(600))
    expect(categoryBombStore.getState().round?.phase).toBe('ACTIVE')
  })

  it('reconciles timer expiry and replays with the same roster', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(10_000)
    start(3)
    categoryBombStore.setState((state) => ({ round: state.round ? { ...state.round, deadlineMs: 10_200 } : null }))
    render(<CategoryBombGame onExit={() => undefined} onSetup={() => undefined} />)
    act(() => vi.advanceTimersByTime(250))
    expect(screen.getByRole('heading', { name: /got exploded/i })).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveAttribute('data-surface', 'result-sheet')
    expect(screen.getByRole('main')).toHaveAttribute('data-outcome', 'timer')
    fireEvent.click(screen.getByRole('button', { name: 'New bomb' }))
    await act(async () => undefined)
    act(() => vi.advanceTimersByTime(1_000))
    act(() => vi.advanceTimersByTime(1_000))
    act(() => vi.advanceTimersByTime(1_000))
    expect(categoryBombStore.getState().round).toMatchObject({ phase: 'ACTIVE' })
    expect(categoryBombStore.getState().round?.settings.players).toHaveLength(3)
  })

  it('shows a compact completed-bomb snapshot and returns to sessions', async () => {
    vi.useFakeTimers()
    start(3)
    const onExit = vi.fn()
    const onSetup = vi.fn()
    render(<CategoryBombGame onExit={onExit} onSetup={onSetup} />)
    fireEvent.click(screen.getByRole('button', { name: /accept .* answer and pass/i }))
    fireEvent.pointerDown(screen.getByRole('button', { name: /hold to explode/i }))
    act(() => vi.advanceTimersByTime(600))

    expect(screen.getByLabelText('Completed bomb stats')).toHaveTextContent('1 accepted answer')
    expect(screen.getByLabelText('Completed bomb stats')).toHaveTextContent('Foul explosion')
    expect(screen.getByRole('main')).toHaveAttribute('data-outcome', 'foul')
    expect(screen.getByTestId('category-bomb-explosion-token')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByLabelText('Completed bomb stats')).toHaveAttribute('data-surface', 'score-summary')
    expect(screen.getByRole('button', { name: 'New bomb' })).toHaveAttribute('data-rank', 'primary')
    expect(screen.getByRole('button', { name: 'Review rules' })).toHaveAttribute('data-rank', 'secondary')
    expect(screen.getByRole('button', { name: 'Return to sessions' })).toHaveAttribute('data-rank', 'tertiary')
    fireEvent.click(screen.getByRole('button', { name: 'Review rules' }))
    expect(onSetup).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: 'Return to sessions' }))
    expect(onExit).toHaveBeenCalledOnce()
  })

  it('restarts devices and announces each re-armed explosion', async () => {
    vi.useFakeTimers()
    start(3)
    const devices: CategoryBombDeviceController = {
      start: vi.fn(async () => undefined),
      playCountdown: vi.fn(),
      playAccept: vi.fn(),
      playExplosion: vi.fn(),
      stop: vi.fn(async () => undefined),
    }
    render(<CategoryBombGame onExit={() => undefined} onSetup={() => undefined} deviceController={devices} />)
    const explode = () => {
      fireEvent.pointerDown(screen.getByRole('button', { name: /hold to explode/i }))
      act(() => vi.advanceTimersByTime(600))
    }

    explode()
    expect(devices.playExplosion).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'New bomb' }))
    await act(async () => undefined)
    act(() => vi.advanceTimersByTime(1_000))
    act(() => vi.advanceTimersByTime(1_000))
    act(() => vi.advanceTimersByTime(1_000))
    explode()
    expect(devices.playExplosion).toHaveBeenCalledTimes(2)
    fireEvent.click(screen.getByRole('button', { name: 'New bomb' }))
    await act(async () => undefined)
    expect(categoryBombStore.getState().round?.phase).not.toBe('ACTIVE')
    expect(devices.start).toHaveBeenCalled()
  })

  it('recovers an explicitly active Category Bomb round through the app shell', () => {
    start(3)
    appStore.setState({ activeGameId: 'category-bomb' })
    render(<App />)
    expect(screen.getByText(categoryBombStore.getState().round!.categoryLabel)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /accept .* answer and pass/i })).toBeInTheDocument()
  })

  it('keeps the roster and turn policy when returning from placement to setup', async () => {
    categoryBombStore.getState().startSetup(['Alex', 'Blair', 'Casey', 'Devon'], 'chaos', {
      enabled: true,
      minMs: 1_200,
      maxMs: 2_400,
    })
    appStore.setState({ activeGameId: 'category-bomb' })
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: '← Setup' }))
    expect(screen.getByLabelText('Player 1 name')).toHaveValue('Alex')
    expect(screen.getAllByRole('textbox')).toHaveLength(4)
    expect(screen.getByRole('radio', { name: /^Chaos/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Add random time on pass/i })).toBeChecked()
    expect(screen.getByLabelText('Minimum seconds')).toHaveValue(1.2)
    expect(screen.getByLabelText('Maximum seconds')).toHaveValue(2.4)
  })

  it('keeps a large roster when returning from ready to setup', async () => {
    categoryBombStore.getState().startSetup(names(13), 'fair-cycle')
    appStore.setState({ activeGameId: 'category-bomb' })
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: '← Setup' }))
    expect(screen.getAllByRole('textbox')).toHaveLength(13)
    expect(screen.getByLabelText('Player 13 name')).toHaveValue('Player 13')
    expect(screen.getByRole('radio', { name: /^Fair cycle/ })).toBeChecked()
  })
})
