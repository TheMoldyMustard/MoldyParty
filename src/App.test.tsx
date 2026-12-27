import 'fake-indexeddb/auto'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { gameStore } from './store/gameStore'
import { categoryBombStore } from './store/categoryBombStore'
import { appStore } from './store/appStore'
import { charadesStore } from './store/charadesStore'
import { preferencesStore } from './store/preferencesStore'

const setup = {
  playerNames: ['Alex', 'Blair', 'Casey'],
  impostorCount: 1,
  pack: {
    id: 'test', packName: 'Test', category: 'Test', source: 'builtIn' as const,
    items: [{ word: 'Moon', hint: 'Orbit' }],
  },
  hintsEnabled: true,
  jesterEnabled: false,
  outlierEnabled: false,
  outlierHintsEnabled: false,
  absoluteVotingEnabled: false,
  discussionDurationSeconds: null,
}

function completePrivateRound() {
  gameStore.getState().confirmRole(); gameStore.getState().confirmRole(); gameStore.getState().confirmRole()
  gameStore.getState().beginVoting()
  for (const targetId of ['player-2', 'player-1', 'player-2']) {
    gameStore.getState().showVote()
    gameStore.getState().castVote(targetId)
    gameStore.getState().confirmVote()
  }
}

describe('MoldyParty app shell', () => {
  beforeEach(() => {
    localStorage.clear()
    categoryBombStore.setState({ round: null, sessionsById: {}, activeSessionId: null, pendingSessionName: null })
    charadesStore.setState({ session: null, sessionsById: {}, activeSessionId: null, pendingSessionName: null })
    appStore.setState({ activeGameId: null, recoveryNotice: '' })
    gameStore.setState({
      setup: null,
      game: null,
      sessionsById: {},
      activeSessionId: null,
      pendingSessionName: null,
      lobbyIntent: 'default',
    })
    preferencesStore.setState({ appearance: 'light' })
  })

  it('uses the light theme contract', () => {
    render(<App />)

    expect(screen.getByTestId('theme-root')).toHaveAttribute('data-theme', 'light')
    expect(screen.getByRole('button', { name: 'Open Impostor' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open Forehead Charades' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open Category Bomb' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open Name Roulette' })).toBeInTheDocument()
  })

  it('mirrors the selected appearance on the app shell', () => {
    preferencesStore.setState({ appearance: 'dark' })

    render(<App />)

    expect(screen.getByTestId('theme-root')).toHaveAttribute('data-theme', 'dark')
  })

  it('offers synchronized Light, Coquette, and Dark appearance controls', async () => {
    const user = userEvent.setup()
    render(<App />)

    const quickSelector = screen.getByRole('radiogroup', { name: 'Quick appearance' })
    expect(within(quickSelector).getAllByRole('radio').map((radio) => radio.getAttribute('aria-label'))).toEqual([
      'Light',
      'Coquette',
      'Dark',
    ])

    await user.click(within(quickSelector).getByRole('radio', { name: 'Coquette' }))
    expect(screen.getByTestId('theme-root')).toHaveAttribute('data-theme', 'coquette')

    await user.click(screen.getByRole('button', { name: 'Settings' }))
    const dialog = screen.getByRole('dialog', { name: 'Settings' })
    const fullSelector = within(dialog).getByRole('radiogroup', { name: 'Appearance' })
    expect(within(fullSelector).getByRole('radio', { name: 'Coquette' })).toBeChecked()

    await user.click(within(fullSelector).getByRole('radio', { name: 'Dark' }))
    expect(screen.getByTestId('theme-root')).toHaveAttribute('data-theme', 'dark')
    expect(within(quickSelector).getByRole('radio', { name: 'Dark' })).toBeChecked()
  })

  it('opens Settings as a modal, closes it with Escape, and restores trigger focus', async () => {
    const user = userEvent.setup()
    render(<App />)
    const trigger = screen.getByRole('button', { name: 'Settings' })

    await user.click(trigger)

    const dialog = screen.getByRole('dialog', { name: 'Settings' })
    expect(within(dialog).getByRole('button', { name: 'Close settings' })).toHaveFocus()
    expect(screen.getByRole('main').querySelector('.brand-lockup')).toHaveProperty('inert', true)

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog', { name: 'Settings' })).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
    expect(screen.getByRole('main').querySelector('.brand-lockup')).toHaveProperty('inert', false)
  })

  it.each(['Light', 'Coquette', 'Dark'])('traps Tab on the selected %s appearance radio', async (mode) => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Settings' }))
    const dialog = screen.getByRole('dialog', { name: 'Settings' })
    const close = within(dialog).getByRole('button', { name: 'Close settings' })
    const selected = within(dialog).getByRole('radio', { name: mode })
    await user.click(selected)

    close.focus()
    await user.keyboard('{Shift>}{Tab}{/Shift}')
    expect(selected).toHaveFocus()
    await user.keyboard('{Tab}')
    expect(close).toHaveFocus()
  })

  it('supports arrow-key navigation across the three-way appearance switch', async () => {
    const user = userEvent.setup()
    render(<App />)
    const quickSelector = screen.getByRole('radiogroup', { name: 'Quick appearance' })
    const light = within(quickSelector).getByRole('radio', { name: 'Light' })

    light.focus()
    await user.keyboard('{ArrowRight}')

    expect(within(quickSelector).getByRole('radio', { name: 'Coquette' })).toBeChecked()
    expect(screen.getByTestId('theme-root')).toHaveAttribute('data-theme', 'coquette')
  })

  it('introduces MoldyParty as a home for offline party games', () => {
    render(<App />)

    expect(screen.getByRole('heading', { name: 'MoldyParty', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Impostor', level: 2 })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Category Bomb', level: 2 })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Name Roulette', level: 2 })).toBeInTheDocument()
    expect(screen.getByText(/find the impostors before they blend in/i)).toBeInTheDocument()
    expect(screen.getByText(/offline party games/i)).toBeInTheDocument()
    expect(screen.queryByText('Pass it. Bluff it. Find them.')).not.toBeInTheDocument()
  })

  it('offers every game in a manual Featured Deck carousel', () => {
    vi.useFakeTimers()
    try {
      render(<App />)

      const carousel = screen.getByRole('region', { name: 'Party games' })
      expect(within(carousel).getAllByRole('article')).toHaveLength(4)
      expect(screen.getByRole('button', { name: 'Previous game' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Next game' })).toBeEnabled()
      expect(screen.getByRole('status')).toHaveTextContent('Game 1 of 4: Impostor')

      fireEvent.keyDown(carousel, { key: 'ArrowRight' })
      expect(screen.getByRole('status')).toHaveTextContent('Game 2 of 4: Forehead Charades')

      act(() => vi.advanceTimersByTime(30_000))
      expect(screen.getByRole('status')).toHaveTextContent('Game 2 of 4: Forehead Charades')

      for (const label of ['Open Impostor', 'Open Forehead Charades', 'Open Category Bomb', 'Open Name Roulette']) {
        expect(screen.getByRole('button', { name: label })).not.toHaveAttribute('tabindex', '-1')
      }
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps a consecutive carousel command selected through intermediate smooth-scroll positions', () => {
    render(<App />)
    const carousel = screen.getByRole('region', { name: 'Party games' })
    const rail = carousel.querySelector<HTMLElement>('.game-carousel__rail')!
    const cards = within(carousel).getAllByRole('article')
    cards.forEach((card, index) => Object.defineProperty(card, 'offsetLeft', { configurable: true, value: index * 320 }))

    fireEvent.click(screen.getByRole('button', { name: 'Next game' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next game' }))
    expect(screen.getByRole('status')).toHaveTextContent('Game 3 of 4: Category Bomb')

    rail.scrollLeft = 320
    fireEvent.scroll(rail)
    expect(screen.getByRole('status')).toHaveTextContent('Game 3 of 4: Category Bomb')

    rail.scrollLeft = 640
    fireEvent.scroll(rail)
    fireEvent.pointerDown(rail)
    rail.scrollLeft = 0
    fireEvent.scroll(rail)
    expect(screen.getByRole('status')).toHaveTextContent('Game 1 of 4: Impostor')
  })

  it('opens Name Roulette and returns to the MoldyParty home screen', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Open Name Roulette' }))
    expect(screen.getByRole('heading', { name: 'Name Roulette', level: 1 })).toBeInTheDocument()
    expect(screen.getAllByRole('textbox')).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: '← MoldyParty' }))
    expect(screen.getByRole('heading', { name: 'MoldyParty', level: 1 })).toBeInTheDocument()
  })

  it('copies names from a saved game session into Name Roulette without changing the session', async () => {
    gameStore.getState().createSession('Friday Crew')
    gameStore.getState().startGame(setup)
    gameStore.getState().returnToLobby()
    const sessionBefore = gameStore.getState().sessionsById
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Open Name Roulette' }))
    await user.selectOptions(screen.getByLabelText('Saved session roster'), screen.getByRole('option', { name: 'Impostor · Friday Crew' }))
    await user.click(screen.getByRole('button', { name: 'Use session names' }))

    expect(screen.getAllByRole('textbox').map((input) => (input as HTMLInputElement).value)).toEqual(['Alex', 'Blair', 'Casey'])
    expect(gameStore.getState().sessionsById).toEqual(sessionBefore)
  })

  it('shows only the useful session action when no sessions exist', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /open impostor/i }))

    expect(screen.getByRole('button', { name: 'Create new session' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Continue a session' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'View session stats' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete session' })).not.toBeInTheDocument()
  })

  it('opens Category Bomb saved sessions and names a group before setup', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Open Category Bomb' }))
    expect(screen.getByRole('heading', { name: 'Category Bomb sessions' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Create new session' }))
    await user.type(screen.getByLabelText('Session name'), 'Bomb Squad')
    await user.click(screen.getByRole('button', { name: 'Set up session' }))

    expect(screen.getByRole('heading', { name: 'Category Bomb' })).toBeInTheDocument()
    expect(categoryBombStore.getState().pendingSessionName).toBe('Bomb Squad')
  })

  it('restores Category Bomb timer and Category Shuffle rules when continuing a saved session', async () => {
    categoryBombStore.getState().createSession('Timed Bombs')
    categoryBombStore.getState().startSetup(['Alex', 'Blair', 'Casey'], 'fair-cycle', undefined, {
      display: 'both', minSeconds: 75, maxSeconds: 90,
    }, undefined, { mode: 'chance', chancePercent: 35 })
    categoryBombStore.getState().abortRound()
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Open Category Bomb' }))
    await user.click(screen.getByRole('button', { name: 'Continue Timed Bombs' }))

    expect(screen.getByRole('radio', { name: 'Number and circle' })).toBeChecked()
    expect(screen.getByLabelText('Fuse minimum seconds')).toHaveValue(75)
    expect(screen.getByLabelText('Fuse maximum seconds')).toHaveValue(90)
    expect(screen.getByRole('radio', { name: /Sometimes change after a valid answer/i })).toBeChecked()
    expect(screen.getByLabelText('Change chance (%)')).toHaveValue(35)
    expect(screen.getByRole('button', { name: 'Add player' })).toBeInTheDocument()
    expect(screen.getByLabelText('Player 1 name')).toBeEnabled()
  })

  it('opens the Category Bomb library and preserves the setup draft on return', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Open Category Bomb' }))
    await user.click(screen.getByRole('button', { name: 'Create new session' }))
    await user.type(screen.getByLabelText('Session name'), 'Library Crew')
    await user.click(screen.getByRole('button', { name: 'Set up session' }))
    await user.type(screen.getByLabelText('Player 1 name'), 'Alex')
    await user.click(screen.getByRole('radio', { name: /Sometimes change after a valid answer/i }))
    await user.clear(screen.getByLabelText('Change chance (%)'))
    await user.type(screen.getByLabelText('Change chance (%)'), '37')

    await user.click(screen.getByRole('button', { name: 'Manage category library' }))
    expect(screen.getByRole('heading', { name: 'Category library' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('New category'), 'Things unique to this test')
    await user.click(screen.getByRole('button', { name: 'Add category' }))
    expect(await screen.findByRole('checkbox', { name: 'Things unique to this test' })).toBeChecked()
    await user.click(screen.getByRole('button', { name: '← Back to setup' }))

    expect(screen.getByLabelText('Player 1 name')).toHaveValue('Alex')
    expect(screen.getByRole('radio', { name: /Sometimes change after a valid answer/i })).toBeChecked()
    expect(screen.getByLabelText('Change chance (%)')).toHaveValue(37)
    expect(await screen.findByRole('checkbox', { name: 'Things unique to this test' })).toBeChecked()
  })

  it('opens Forehead Charades saved sessions and names a group before setup', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Open Forehead Charades' }))
    expect(screen.getByRole('heading', { name: 'Forehead Charades sessions' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Create new session' }))
    await user.type(screen.getByLabelText('Session name'), 'Guess Crew')
    await user.click(screen.getByRole('button', { name: 'Set up session' }))

    expect(screen.getByRole('heading', { name: 'Forehead Charades' })).toBeInTheDocument()
    expect(charadesStore.getState().pendingSessionName).toBe('Guess Crew')
  })

  it('routes an unrecoverable active Charades pointer to its manager with a notice', async () => {
    appStore.setState({ activeGameId: 'charades' })
    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Forehead Charades sessions' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/unfinished Charades game could not be recovered/i)
  })

  it('views Forehead Charades stats and continues with a locked roster', async () => {
    charadesStore.getState().createSession('Guess Crew')
    charadesStore.getState().startSession({
      mode: 'classic',
      packId: 'test-pack',
      packName: 'Test Pack',
      durationSeconds: 60,
      categories: [],
      vibes: [],
      motionEnabled: false,
      henyoTapAnswersEnabled: false,
      noRepeatEnabled: false,
      players: [{ id: 'p1', name: 'Alex' }, { id: 'p2', name: 'Blair' }],
    }, [{ word: 'Moon', category: 'object' }, { word: 'Star', category: 'object' }])
    charadesStore.getState().resetSession()
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Open Forehead Charades' }))
    await user.click(screen.getByRole('button', { name: 'View stats for Guess Crew' }))
    const charadesStats = screen.getByRole('table', { name: 'Guess Crew Forehead Charades session stats' })
    expect(charadesStats).toHaveTextContent('Alex')
    expect(charadesStats.parentElement).toHaveAttribute('data-surface', 'score-table')
    expect(screen.getByLabelText('Forehead Charades session totals')).toHaveAttribute('data-surface', 'score-summary')
    await user.click(screen.getByRole('button', { name: '← Sessions' }))
    await user.click(screen.getByRole('button', { name: 'Continue Guess Crew' }))

    expect(screen.getByLabelText('Player 1 name')).toHaveValue('Alex')
    expect(screen.getByLabelText('Player 1 name')).toBeDisabled()
    expect(screen.getByText(/roster is locked for this saved session/i)).toBeInTheDocument()
  })

  it('keeps a Charades session when its previous pack is unavailable and asks for another', async () => {
    charadesStore.getState().createSession('Missing Pack Crew')
    charadesStore.getState().startSession({
      mode: 'classic', packId: 'removed-pack', packName: 'Removed Pack', durationSeconds: 60,
      categories: [], vibes: [], motionEnabled: false, henyoTapAnswersEnabled: false, noRepeatEnabled: false,
      players: [{ id: 'p1', name: 'Alex' }, { id: 'p2', name: 'Blair' }],
    }, [{ word: 'Moon', category: 'object' }, { word: 'Star', category: 'object' }])
    const sessionId = charadesStore.getState().activeSessionId!
    charadesStore.getState().resetSession()
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Open Forehead Charades' }))
    await user.click(screen.getByRole('button', { name: 'Continue Missing Pack Crew' }))

    expect(await screen.findByRole('status')).toHaveTextContent(/Removed Pack is no longer available.*choose another pack/i)
    expect(charadesStore.getState().sessionsById[sessionId]).toBeDefined()
    expect(screen.getByLabelText('Player 1 name')).toHaveValue('Alex')
  })

  it('names a new session before opening round setup', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /open impostor/i }))
    await user.click(screen.getByRole('button', { name: 'Create new session' }))

    await user.type(screen.getByLabelText('Session name'), 'Friday Crew')
    await user.click(screen.getByRole('button', { name: 'Set up session' }))

    expect(screen.getByRole('heading', { name: 'Who can you trust?' })).toBeInTheDocument()
    expect(gameStore.getState().pendingSessionName).toBe('Friday Crew')
  })

  it('views a saved session stats table without starting a round', async () => {
    gameStore.getState().createSession('Friday Crew')
    gameStore.getState().startGame(setup)
    gameStore.getState().returnToLobby()
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /open impostor/i }))
    await user.click(screen.getByRole('button', { name: 'View stats for Friday Crew' }))

    expect(screen.getByRole('heading', { name: 'Friday Crew stats' })).toBeInTheDocument()
    const impostorStats = screen.getByRole('table', { name: 'Friday Crew session stats' })
    expect(impostorStats).toHaveTextContent('Alex')
    expect(impostorStats.parentElement).toHaveAttribute('data-surface', 'score-table')
    expect(gameStore.getState().game).toBeNull()
  })

  it('continues a session immediately from its card', async () => {
    gameStore.getState().createSession('Friday Crew')
    gameStore.getState().startGame(setup)
    gameStore.getState().confirmRole()
    gameStore.getState().returnToLobby()
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /open impostor/i }))
    await user.click(screen.getByRole('button', { name: 'Continue Friday Crew' }))

    expect(screen.getByRole('heading', { name: 'Pass to Blair' })).toBeInTheDocument()
  })

  it('can cancel or confirm aborting an active game without recording it', async () => {
    gameStore.getState().createSession('Friday Crew')
    gameStore.getState().startGame(setup)
    const sessionId = gameStore.getState().activeSessionId!
    const user = userEvent.setup()
    render(<App />)

    expect(screen.getByRole('button', { name: 'Abort game' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Abort game' }))
    const abortDialog = screen.getByRole('dialog')
    expect(abortDialog).toHaveTextContent('Abort this game?')
    expect(abortDialog).toHaveAccessibleDescription('This clears the current round. Completed session stats stay unchanged.')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('heading', { name: 'Pass to Alex' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Abort game' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Abort game' }))

    expect(screen.getByRole('heading', { name: 'Impostor sessions' })).toBeInTheDocument()
    expect(gameStore.getState().sessionsById[sessionId].currentGame).toBeNull()
    expect(gameStore.getState().sessionsById[sessionId].completedRounds).toBe(0)
  })

  it('does not show abort controls after a round is complete', () => {
    gameStore.getState().createSession('Friday Crew')
    gameStore.getState().startGame(setup)
    gameStore.getState().confirmRole(); gameStore.getState().confirmRole(); gameStore.getState().confirmRole()
    gameStore.getState().beginVoting()
    for (const targetId of ['player-2', 'player-1', 'player-2']) {
      gameStore.getState().showVote()
      gameStore.getState().castVote(targetId)
      gameStore.getState().confirmVote()
    }

    render(<App />)

    expect(screen.getByRole('heading', { name: 'Blair was voted out' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Abort game' })).not.toBeInTheDocument()
  })

  it('changes category directly within the active saved session', async () => {
    gameStore.getState().createSession('Friday Crew')
    gameStore.getState().startGame(setup)
    completePrivateRound()
    const sessionId = gameStore.getState().activeSessionId!
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Change category' }))

    expect(screen.getByRole('heading', { name: 'Pick a category' })).toHaveFocus()
    expect(screen.getByLabelText('Player 1 name')).toBeDisabled()
    expect(gameStore.getState().activeSessionId).toBe(sessionId)
    expect(Object.keys(gameStore.getState().sessionsById)).toEqual([sessionId])
  })

  it('returns from a completed round to the session manager', async () => {
    gameStore.getState().createSession('Friday Crew')
    gameStore.getState().startGame(setup)
    completePrivateRound()
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Return to sessions' }))

    expect(screen.getByRole('heading', { name: 'Impostor sessions' })).toBeInTheDocument()
    expect(gameStore.getState().activeSessionId).toBeNull()
  })

  it('keeps the abort control available through discussion and voting', async () => {
    gameStore.getState().createSession('Friday Crew')
    gameStore.getState().startGame({ ...setup, discussionDurationSeconds: 180 })
    gameStore.getState().confirmRole(); gameStore.getState().confirmRole(); gameStore.getState().confirmRole()
    const user = userEvent.setup()
    render(<App />)

    expect(screen.getByRole('heading', { name: 'Discussion time' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Abort game' })).toBeInTheDocument()
    expect(gameStore.getState().isDiscussionTimerRunning).toBe(true)
    gameStore.getState().beginVoting()
    expect(screen.getByRole('button', { name: 'Abort game' })).toBeInTheDocument()
    gameStore.getState().showVote()
    gameStore.getState().castVote('player-2')
    await user.click(screen.getByRole('button', { name: 'Abort game' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.getByRole('heading', { name: 'Who should be voted out?' })).toBeInTheDocument()
    expect(gameStore.getState().pendingVote).toEqual(['player-2'])
    expect(gameStore.getState().isDiscussionTimerRunning).toBe(true)
  })

  it('keeps the abort control available during Outlier guessing', () => {
    gameStore.getState().createSession('Special Crew')
    gameStore.getState().startGame({
      ...setup,
      playerNames: ['Alex', 'Blair', 'Casey', 'Devon'],
      outlierEnabled: true,
    })
    gameStore.getState().confirmRole(); gameStore.getState().confirmRole(); gameStore.getState().confirmRole(); gameStore.getState().confirmRole()
    gameStore.getState().beginVoting()
    for (const [index, voterId] of ['player-1', 'player-2', 'player-3', 'player-4'].entries()) {
      gameStore.getState().showVote()
      gameStore.getState().castVote(voterId === 'player-2' ? 'player-1' : 'player-2')
      gameStore.getState().confirmVote()
      if (index < 3) expect(gameStore.getState().game?.phase).toBe('VOTING')
    }

    render(<App />)

    expect(screen.getByRole('heading', { name: /Pass to/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Abort game' })).toBeInTheDocument()
  })

  it('locks player names when a saved session continues to setup', async () => {
    gameStore.getState().createSession('Friday Crew')
    gameStore.getState().startGame(setup)
    gameStore.setState((state) => ({
      sessionsById: {
        ...state.sessionsById,
        [state.activeSessionId!]: { ...state.sessionsById[state.activeSessionId!], currentGame: null },
      },
      game: null,
      activeSessionId: null,
    }))
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /open impostor/i }))
    await user.click(screen.getByRole('button', { name: 'Continue Friday Crew' }))

    expect(screen.getByLabelText('Player 1 name')).toBeDisabled()
  })

  it('returns from saved-session setup to the session manager', async () => {
    gameStore.getState().createSession('Friday Crew')
    gameStore.getState().startGame(setup)
    gameStore.setState((state) => ({
      sessionsById: {
        ...state.sessionsById,
        [state.activeSessionId!]: { ...state.sessionsById[state.activeSessionId!], currentGame: null },
      },
      game: null,
      activeSessionId: null,
    }))
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /open impostor/i }))
    await user.click(screen.getByRole('button', { name: 'Continue Friday Crew' }))
    await user.click(screen.getByRole('button', { name: '← MoldyParty' }))

    expect(screen.getByRole('heading', { name: 'Impostor sessions' })).toBeInTheDocument()
  })

  it('renames a session from its card without continuing it', async () => {
    gameStore.getState().createSession('Friday Crew')
    gameStore.getState().startGame(setup)
    gameStore.getState().returnToLobby()
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /open impostor/i }))

    await user.click(screen.getByRole('button', { name: 'Rename Friday Crew' }))
    const renameDialog = screen.getByRole('dialog', { name: 'Rename Friday Crew' })
    const nameInput = within(renameDialog).getByLabelText('Session name')
    await user.clear(nameInput)
    await user.type(nameInput, 'Weekend Crew')
    await user.click(within(renameDialog).getByRole('button', { name: 'Save session name' }))

    expect(screen.getByRole('button', { name: 'Continue Weekend Crew' })).toBeInTheDocument()
    expect(gameStore.getState().sessionsById[Object.keys(gameStore.getState().sessionsById)[0]].name).toBe('Weekend Crew')
    expect(gameStore.getState().activeSessionId).toBeNull()
    expect(gameStore.getState().game).toBeNull()
  })

  it('confirms before deleting the session whose card action was used', async () => {
    gameStore.getState().createSession('Friday Crew')
    gameStore.getState().startGame(setup)
    gameStore.getState().returnToLobby()
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: /open impostor/i }))
    const deleteButton = screen.getByRole('button', { name: 'Delete Friday Crew' })
    await user.click(deleteButton)

    const deleteDialog = screen.getByRole('dialog')
    expect(deleteDialog).toHaveTextContent('Friday Crew')
    expect(deleteDialog).toHaveAccessibleDescription('This permanently removes its stats and any unfinished round from this browser.')
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    expect(gameStore.getState().sessionsById).not.toEqual({})
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(deleteButton).toHaveFocus()

    await user.click(deleteButton)
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete Friday Crew' }))
    expect(gameStore.getState().sessionsById).toEqual({})
    expect(screen.getByRole('button', { name: 'Create new session' })).toHaveFocus()
  })
})
