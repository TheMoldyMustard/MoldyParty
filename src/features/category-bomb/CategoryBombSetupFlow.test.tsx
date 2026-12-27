import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CategoryBombSetupScreen from './CategoryBombSetupScreen'
import CategoryBombPlacementScreen from './CategoryBombPlacementScreen'
import CategoryBombReadyScreen from './CategoryBombReadyScreen'
import { categoryBombStore } from '../../store/categoryBombStore'
import type { CategoryBombCategoryRepository } from './categoryBombCategoryDb'

function names(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `Player ${index + 1}`)
}

describe('Category Bomb setup and pre-round screens', () => {
  beforeEach(() => {
    localStorage.clear()
    categoryBombStore.setState({ round: null, sessionsById: {}, activeSessionId: null, pendingSessionName: null })
  })

  it('validates names and starts a radial setup for twelve players', async () => {
    const user = userEvent.setup()
    render(<CategoryBombSetupScreen onBack={() => undefined} initialPlayerNames={names(12)} />)
    expect(screen.getByRole('main')).toHaveAttribute('data-surface', 'setup-board')
    expect(screen.getByRole('region', { name: 'Who’s playing?' })).toHaveAttribute('data-surface', 'setup-card')
    expect(screen.getByRole('region', { name: 'Screen layout' })).toHaveAttribute('data-surface', 'setup-card')
    expect(screen.getByRole('region', { name: 'Turn rules' })).toHaveAttribute('data-surface', 'setup-card')
    expect(screen.getByRole('status', { name: 'Screen layout mode' })).toHaveAttribute('data-state', 'radial')
    expect(screen.getByRole('group', { name: 'Picking players' })).toHaveAttribute('data-surface', 'rule-card')
    expect(screen.getByRole('group', { name: 'Bomb timer' })).toHaveAttribute('data-surface', 'rule-card')
    expect(screen.getByRole('group', { name: 'Pass timing' })).toHaveAttribute('data-surface', 'rule-card')
    expect(screen.getByRole('group', { name: 'Category Shuffle' })).toHaveAttribute('data-surface', 'rule-card')
    expect(screen.getByRole('group', { name: 'Device' })).toHaveAttribute('data-surface', 'rule-card')
    expect(screen.getByRole('radio', { name: /Fair cycle/i }).closest('label')).toHaveAttribute('data-selected', 'true')
    expect(screen.getByRole('radio', { name: 'Hidden' }).closest('label')).toHaveAttribute('data-selected', 'true')
    expect(screen.getByLabelText('Fuse minimum seconds').closest('label')).toHaveAttribute('data-field', 'fuse')
    expect(screen.getByRole('checkbox', { name: /Add random time on pass/i }).closest('label')).toHaveAttribute('data-state', 'off')
    expect(screen.getByText('Radial board')).toBeInTheDocument()
    expect(screen.getAllByRole('textbox')).toHaveLength(12)
    await user.click(screen.getByRole('button', { name: 'Arrange players' }))
    expect(categoryBombStore.getState().round).toMatchObject({ phase: 'PLACEMENT', displayMode: 'radial' })
  })

  it('allows saved-session names and additions while preventing player removal', async () => {
    const user = userEvent.setup()
    render(<CategoryBombSetupScreen onBack={() => undefined} initialPlayerNames={names(3)} playerRemovalLocked />)

    expect(screen.getByText(/names can be edited and new players can be added/i)).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Who’s playing?' })).toHaveAttribute('data-state', 'add-rename')
    expect(screen.getAllByRole('textbox')).toHaveLength(3)
    screen.getAllByRole('textbox').forEach((input) => expect(input).toBeEnabled())
    await user.clear(screen.getByLabelText('Player 1 name'))
    await user.type(screen.getByLabelText('Player 1 name'), 'Alexandra')
    await user.click(screen.getByRole('button', { name: 'Add player' }))
    expect(screen.getByLabelText('Player 1 name')).toHaveValue('Alexandra')
    expect(screen.getAllByRole('textbox')).toHaveLength(4)
    expect(screen.queryByRole('button', { name: /Remove player/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: /Chaos/i }))
    expect(screen.getByRole('radio', { name: /Chaos/i })).toBeChecked()
  })

  it('switches automatically at the thirteenth player and returns to radial after removal', async () => {
    const user = userEvent.setup()
    render(<CategoryBombSetupScreen onBack={() => undefined} initialPlayerNames={names(12)} />)
    await user.click(screen.getByRole('button', { name: 'Add player' }))
    expect(screen.getByText('Large group — current name only')).toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'Screen layout mode' })).toHaveAttribute('data-state', 'name-only')
    expect(screen.getByText(/the arrow and seating board are hidden/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remove player 13' }))
    expect(screen.getByText('Radial board')).toBeInTheDocument()
  })

  it('keeps a fifty-player roster usable and starts name-only ready mode', async () => {
    const user = userEvent.setup()
    render(<CategoryBombSetupScreen onBack={() => undefined} initialPlayerNames={names(50)} />)
    expect(screen.getAllByRole('textbox')).toHaveLength(50)
    await user.click(screen.getByRole('button', { name: 'Start large-group game' }))
    expect(categoryBombStore.getState().round).toMatchObject({ phase: 'READY', displayMode: 'name-only' })
  })

  it('shows actionable validation errors without starting', async () => {
    const user = userEvent.setup()
    render(<CategoryBombSetupScreen onBack={() => undefined} initialPlayerNames={['Alex', ' alex ']} />)
    await user.click(screen.getByRole('button', { name: 'Arrange players' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Player names must be unique.')
    expect(screen.getByRole('alert')).toHaveAttribute('data-tone', 'danger')
    expect(categoryBombStore.getState().round).toBeNull()
  })

  it('keeps random pass time off by default and stores an enabled range', async () => {
    const user = userEvent.setup()
    render(<CategoryBombSetupScreen onBack={() => undefined} initialPlayerNames={names(3)} />)
    const toggle = screen.getByRole('checkbox', { name: /Add random time on pass/i })
    const minimum = screen.getByLabelText('Minimum seconds')
    const maximum = screen.getByLabelText('Maximum seconds')
    expect(toggle).not.toBeChecked()
    expect(minimum).toBeDisabled()
    expect(maximum).toBeDisabled()
    expect(minimum).toHaveValue(0.5)
    expect(maximum).toHaveValue(3)

    await user.click(toggle)
    expect(toggle.closest('label')).toHaveAttribute('data-state', 'on')
    await user.clear(minimum)
    await user.type(minimum, '1.2')
    await user.clear(maximum)
    await user.type(maximum, '2.4')
    await user.click(screen.getByRole('button', { name: 'Arrange players' }))
    expect(categoryBombStore.getState().round?.settings).toMatchObject({
      passTimeBonusEnabled: true,
      passTimeBonusMinMs: 1_200,
      passTimeBonusMaxMs: 2_400,
    })
  })

  it('stores a visible timer style and inclusive whole-second fuse range', async () => {
    const user = userEvent.setup()
    render(<CategoryBombSetupScreen onBack={() => undefined} initialPlayerNames={names(3)} />)
    expect(screen.getByRole('radio', { name: 'Hidden' })).toBeChecked()
    expect(screen.getByLabelText('Fuse minimum seconds')).toHaveValue(60)
    expect(screen.getByLabelText('Fuse maximum seconds')).toHaveValue(120)

    await user.click(screen.getByRole('radio', { name: 'Number and circle' }))
    await user.clear(screen.getByLabelText('Fuse minimum seconds'))
    await user.type(screen.getByLabelText('Fuse minimum seconds'), '75')
    await user.clear(screen.getByLabelText('Fuse maximum seconds'))
    await user.type(screen.getByLabelText('Fuse maximum seconds'), '90')
    await user.click(screen.getByRole('button', { name: 'Arrange players' }))

    expect(categoryBombStore.getState().round?.settings).toMatchObject({
      timerDisplay: 'both',
      fuseMinSeconds: 75,
      fuseMaxSeconds: 90,
    })
  })

  it('stores Chance and Every pass Category Shuffle rules', async () => {
    const user = userEvent.setup()
    render(<CategoryBombSetupScreen onBack={() => undefined} initialPlayerNames={names(3)} />)
    expect(screen.getByRole('radio', { name: /One category for the whole bomb/i })).toBeChecked()

    await user.click(screen.getByRole('radio', { name: /Sometimes change after a valid answer/i }))
    const chance = screen.getByLabelText('Change chance (%)')
    expect(chance).toHaveValue(50)
    await user.clear(chance)
    await user.type(chance, '35')
    await user.click(screen.getByRole('button', { name: 'Arrange players' }))
    expect(categoryBombStore.getState().round?.settings).toMatchObject({
      categoryChangeMode: 'chance',
      categoryChangeChancePercent: 35,
    })

    await user.click(screen.getByRole('radio', { name: /Give every next player a new category/i }))
    await user.click(screen.getByRole('button', { name: 'Arrange players' }))
    expect(categoryBombStore.getState().round?.settings.categoryChangeMode).toBe('always')
  })

  it('requires at least two enabled categories when Category Shuffle can change', async () => {
    const user = userEvent.setup()
    const repository: CategoryBombCategoryRepository = {
      list: vi.fn().mockResolvedValue([{ id: 'only', label: 'Only category', source: 'custom', enabled: true }]),
      put: vi.fn().mockResolvedValue(undefined),
      setEnabled: vi.fn().mockResolvedValue(undefined),
      rename: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
    }
    render(<CategoryBombSetupScreen onBack={() => undefined} initialPlayerNames={names(3)} categoryRepository={repository} />)
    await screen.findByRole('checkbox', { name: 'Only category' })
    await user.click(screen.getByRole('radio', { name: /Give every next player a new category/i }))
    await user.click(screen.getByRole('button', { name: 'Arrange players' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Category Shuffle needs at least two enabled categories.')
    expect(categoryBombStore.getState().round).toBeNull()
  })

  it('persists category toggles and starts with only the enabled category snapshot', async () => {
    const user = userEvent.setup()
    const repository: CategoryBombCategoryRepository = {
      list: vi.fn().mockResolvedValue([
        { id: 'kitchen-things', label: 'Things in a kitchen', source: 'builtIn', enabled: true },
        { id: 'party', label: 'Foods served at a party', source: 'custom', enabled: true },
      ]),
      put: vi.fn().mockResolvedValue(undefined),
      setEnabled: vi.fn().mockResolvedValue(undefined),
      rename: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
    }
    render(<CategoryBombSetupScreen onBack={() => undefined} initialPlayerNames={names(3)} categoryRepository={repository} />)

    const kitchen = await screen.findByRole('checkbox', { name: 'Things in a kitchen' })
    const party = screen.getByRole('checkbox', { name: 'Foods served at a party' })
    expect(kitchen).toBeChecked()
    expect(party).toBeChecked()
    await user.click(kitchen)
    expect(kitchen).not.toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Arrange players' }))

    expect(categoryBombStore.getState().sessionsById[categoryBombStore.getState().activeSessionId!].setup.categoryPool).toEqual([
      { id: 'party', label: 'Foods served at a party' },
    ])
  })

  it('requires at least one enabled category', async () => {
    const user = userEvent.setup()
    const repository: CategoryBombCategoryRepository = {
      list: vi.fn().mockResolvedValue([{ id: 'kitchen-things', label: 'Things in a kitchen', source: 'builtIn', enabled: false }]),
      put: vi.fn().mockResolvedValue(undefined),
      setEnabled: vi.fn().mockResolvedValue(undefined),
      rename: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(undefined),
    }
    render(<CategoryBombSetupScreen onBack={() => undefined} initialPlayerNames={names(3)} categoryRepository={repository} />)
    await screen.findByRole('checkbox', { name: 'Things in a kitchen' })
    await user.click(screen.getByRole('button', { name: 'Arrange players' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Choose at least one category.')
    expect(categoryBombStore.getState().round).toBeNull()
  })

  it('blocks invalid fuse ranges with an actionable error', async () => {
    const user = userEvent.setup()
    render(<CategoryBombSetupScreen onBack={() => undefined} initialPlayerNames={names(3)} />)
    await user.clear(screen.getByLabelText('Fuse minimum seconds'))
    await user.type(screen.getByLabelText('Fuse minimum seconds'), '121')
    await user.click(screen.getByRole('button', { name: 'Arrange players' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Minimum fuse time cannot exceed maximum.')
    expect(categoryBombStore.getState().round).toBeNull()
  })

  it('blocks a reversed enabled pass-time range with an actionable error', async () => {
    const user = userEvent.setup()
    render(<CategoryBombSetupScreen onBack={() => undefined} initialPlayerNames={names(3)} />)
    await user.click(screen.getByRole('checkbox', { name: /Add random time on pass/i }))
    const minimum = screen.getByLabelText('Minimum seconds')
    const maximum = screen.getByLabelText('Maximum seconds')
    await user.clear(minimum)
    await user.type(minimum, '3')
    await user.clear(maximum)
    await user.type(maximum, '0.5')
    await user.click(screen.getByRole('button', { name: 'Arrange players' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Minimum pass-time bonus cannot exceed maximum.')
    expect(categoryBombStore.getState().round).toBeNull()
  })

  it('blocks an empty enabled pass-time value instead of treating it as zero', async () => {
    const user = userEvent.setup()
    render(<CategoryBombSetupScreen onBack={() => undefined} initialPlayerNames={names(3)} />)
    await user.click(screen.getByRole('checkbox', { name: /Add random time on pass/i }))
    await user.clear(screen.getByLabelText('Minimum seconds'))
    await user.click(screen.getByRole('button', { name: 'Arrange players' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Pass-time bonus must be a finite number.')
    expect(categoryBombStore.getState().round).toBeNull()
  })

  it('uses the default retained range when an incomplete bonus draft is disabled', async () => {
    const user = userEvent.setup()
    render(<CategoryBombSetupScreen onBack={() => undefined} initialPlayerNames={names(3)} />)
    const toggle = screen.getByRole('checkbox', { name: /Add random time on pass/i })
    await user.click(toggle)
    await user.clear(screen.getByLabelText('Minimum seconds'))
    await user.click(toggle)
    await user.click(screen.getByRole('button', { name: 'Arrange players' }))

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(categoryBombStore.getState().round?.settings).toMatchObject({
      passTimeBonusEnabled: false,
      passTimeBonusMinMs: 500,
      passTimeBonusMaxMs: 3_000,
    })
  })

  it('swaps radial names and arms from the placement screen', async () => {
    categoryBombStore.getState().startSetup(names(4), 'fair-cycle')
    const before = categoryBombStore.getState().round!
    const [first, second] = before.settings.players
    const user = userEvent.setup()
    const onBack = vi.fn()
    render(<CategoryBombPlacementScreen round={before} onBack={onBack} />)
    expect(screen.getByRole('main')).toHaveAttribute('data-surface', 'placement-table')
    expect(screen.getByRole('group', { name: 'Player seating board' })).toHaveAttribute('data-surface', 'tabletop-board')
    expect(screen.getByTestId('category-bomb-placement-arrow')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: `Move ${first.name}` }))
    expect(screen.getByRole('button', { name: `Selected ${first.name}` })).toHaveAttribute('data-state', 'selected')
    expect(screen.getByTestId('category-bomb-placement-arrow').style.rotate).toMatch(/deg/)
    await user.click(screen.getByRole('button', { name: `Swap with ${second.name}` }))
    expect(screen.getByRole('status')).toHaveTextContent(`${first.name} and ${second.name} swapped`)
    expect(categoryBombStore.getState().round?.settings.players[0].seat).toBe(second.seat)
    await user.click(screen.getByRole('button', { name: '← Setup' }))
    expect(onBack).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Arm bomb' }))
    expect(categoryBombStore.getState().round?.phase).toBe('ACTIVE')
  })

  it('fits every supported radial seat and wraps long player names', () => {
    const playerNames = names(12)
    playerNames[0] = 'W'.repeat(24)
    categoryBombStore.getState().startSetup(playerNames, 'fair-cycle')
    const round = categoryBombStore.getState().round!
    render(<CategoryBombPlacementScreen round={round} onBack={() => undefined} />)

    const board = screen.getByRole('group', { name: 'Player seating board' })
    expect(screen.getAllByTestId('category-bomb-seat')).toHaveLength(12)
    expect(screen.getByText(playerNames[0])).toHaveAttribute('data-wrap', 'anywhere')
    expect(board).toHaveAttribute('data-player-count', '12')
  })

  it('counts player-name length consistently for supplementary characters', async () => {
    const user = userEvent.setup()
    render(<CategoryBombSetupScreen onBack={() => undefined} initialPlayerNames={['Alex', 'Blair']} />)
    const input = screen.getByLabelText('Player 1 name')
    await user.clear(input)
    await user.type(input, '😀'.repeat(24))
    expect(input).toHaveValue('😀'.repeat(24))
  })

  it('supports drag swapping while announcing the result', () => {
    categoryBombStore.getState().startSetup(names(4), 'fair-cycle')
    const before = categoryBombStore.getState().round!
    const [first, second] = before.settings.players
    render(<CategoryBombPlacementScreen round={before} onBack={() => undefined} />)
    fireEvent.dragStart(screen.getByRole('button', { name: `Move ${first.name}` }))
    const target = screen.getByRole('button', { name: `Swap with ${second.name}` })
    fireEvent.dragOver(target)
    fireEvent.drop(target)
    expect(categoryBombStore.getState().round?.settings.players[0].seat).toBe(second.seat)
    expect(screen.getByRole('status')).toHaveTextContent(`${first.name} and ${second.name} swapped`)
  })

  it('renders no seats or arrow in large-group ready mode', async () => {
    categoryBombStore.getState().startSetup(names(13), 'fair-cycle')
    const round = categoryBombStore.getState().round!
    const user = userEvent.setup()
    render(<CategoryBombReadyScreen round={round} onBack={() => undefined} />)
    expect(screen.getByRole('main')).toHaveAttribute('data-surface', 'ready-card')
    expect(screen.getByRole('main')).toHaveAttribute('data-context', 'name-only')
    expect(screen.queryByTestId('category-bomb-placement-arrow')).not.toBeInTheDocument()
    expect(screen.queryByTestId('category-bomb-seat')).not.toBeInTheDocument()
    expect(screen.getByText(/current player's name will fill the screen/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Arm bomb' }))
    expect(categoryBombStore.getState().round?.phase).toBe('ACTIVE')
  })

  it('wraps a long ready category and exposes back and arm actions', async () => {
    categoryBombStore.getState().startSetup(names(13), 'fair-cycle')
    const longCategory = 'Things You Might Discover During a Very Long Family Road Trip'
    const round = { ...categoryBombStore.getState().round!, categoryLabel: longCategory }
    const onBack = vi.fn()
    const onArm = vi.fn()
    const user = userEvent.setup()
    render(<CategoryBombReadyScreen round={round} onBack={onBack} onArm={onArm} />)

    expect(screen.getByText(longCategory)).toHaveAttribute('data-wrap', 'anywhere')
    expect(screen.getByText(longCategory).closest('div')).toHaveAttribute('data-surface', 'category-card')
    await user.click(screen.getByRole('button', { name: '← Setup' }))
    await user.click(screen.getByRole('button', { name: 'Arm bomb' }))
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(onArm).toHaveBeenCalledTimes(1)
  })
})
