import 'fake-indexeddb/auto'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App'
import { beginTurn, createCharadesSession, type CharadesSession, type CharadesSettings } from '../../domain/charades'
import { appStore } from '../../store/appStore'
import { charadesStore } from '../../store/charadesStore'
import { gameStore } from '../../store/gameStore'
import CharadesSetupScreen from './CharadesSetupScreen'
import RoundSummaryScreen from './RoundSummaryScreen'
import SessionSummaryScreen from './SessionSummaryScreen'

const henyoSettings: CharadesSettings = {
  mode: 'henyo',
  packId: 'test-pack',
  packName: 'Test Pack',
  durationSeconds: 120,
  categories: [],
  vibes: [],
  motionEnabled: false,
  henyoTapAnswersEnabled: true,
  noRepeatEnabled: false,
}

async function openNewSession(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /open forehead charades/i }))
  await user.click(screen.getByRole('button', { name: 'Create new session' }))
  await user.type(screen.getByLabelText('Session name'), 'Test Crew')
  await user.click(screen.getByRole('button', { name: 'Set up session' }))
}

describe('Forehead Charades interface', () => {
  beforeEach(() => {
    localStorage.clear()
    appStore.setState({ activeGameId: null, recoveryNotice: '' })
    charadesStore.setState({ session: null, sessionsById: {}, activeSessionId: null, pendingSessionName: null })
    gameStore.setState({ game: null, setup: null })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('launches setup with all four modes and Henyo fixed at two minutes', async () => {
    const user = userEvent.setup()
    render(<App />)

    await openNewSession(user)
    expect(screen.getByRole('heading', { name: 'Forehead Charades' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveAttribute('data-surface', 'setup-board')
    expect(screen.getByRole('region', { name: 'Who’s playing?' })).toHaveAttribute('data-surface', 'setup-card')
    expect(screen.getByRole('region', { name: 'Choose a mode' })).toHaveAttribute('data-surface', 'setup-card')
    expect(screen.getByRole('region', { name: 'Pick words' })).toHaveAttribute('data-surface', 'setup-card')
    expect(screen.getByRole('region', { name: 'Round controls' })).toHaveAttribute('data-surface', 'setup-card')
    expect(screen.getByRole('radio', { name: /Classic/i })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Henyo/i })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /One-Word/i })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Team Relay/i })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Classic/i }).closest('label')).toHaveAttribute('data-selected', 'true')
    expect(screen.getByRole('radio', { name: /Animals/i }).closest('label')).toHaveAttribute('data-surface', 'pack-tile')
    expect(screen.getByLabelText('Turn duration').closest('label')).toHaveAttribute('data-surface', 'timer-control')
    expect(screen.getByRole('checkbox', { name: 'Tilt controls' }).closest('label')).toHaveAttribute('data-surface', 'device-option')

    await user.click(screen.getByRole('radio', { name: /Henyo/i }))
    expect(screen.getByText('2:00 fixed')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Food / Pagkain' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Pop Culture / Local' })).toBeInTheDocument()
  })

  it('marks validation, locked roster, and legacy recovery notices as distinct setup states', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<App />)
    await openNewSession(user)
    await user.clear(screen.getByLabelText('Player 2 name'))
    await user.type(screen.getByLabelText('Player 2 name'), 'Player 1')
    await user.click(screen.getByRole('button', { name: 'Start game' }))
    expect(screen.getByRole('alert')).toHaveAttribute('data-tone', 'danger')
    unmount()

    render(<CharadesSetupScreen
      onBack={() => undefined}
      onManagePacks={() => undefined}
      initialPlayers={[{ id: 'p1', name: 'Alex' }, { id: 'p2', name: 'Blair' }]}
      rosterLocked
      legacyTrackingNotice
    />)
    expect(screen.getByRole('region', { name: 'Who’s playing?' })).toHaveAttribute('data-state', 'locked')
    expect(screen.getByRole('status')).toHaveAttribute('data-tone', 'notice')
    expect(screen.getByLabelText('Player 1 name')).toBeDisabled()
  })

  it('enables tilt by default for new sessions', async () => {
    const user = userEvent.setup()
    render(<App />)

    await openNewSession(user)
    const tiltControls = screen.getByRole('checkbox', { name: 'Tilt controls' })
    expect(tiltControls).toBeEnabled()
    expect(tiltControls).toBeChecked()

    await user.click(screen.getByRole('button', { name: 'Start game' }))

    expect(charadesStore.getState().session?.settings.motionEnabled).toBe(true)
  })

  it('persists an explicit tilt opt-out for tap-only play', async () => {
    const user = userEvent.setup()
    render(<App />)

    await openNewSession(user)
    const tiltControls = screen.getByRole('checkbox', { name: 'Tilt controls' })

    await user.click(tiltControls)
    expect(tiltControls).not.toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Start game' }))

    expect(charadesStore.getState().session?.settings.motionEnabled).toBe(false)
  })

  it('runs Get Ready before the timer, accepts a correct tap, and shows the recap', async () => {
    const user = userEvent.setup()
    render(<App />)
    await openNewSession(user)
    await user.click(screen.getByRole('checkbox', { name: /Tilt controls/i }))
    await user.click(screen.getByRole('button', { name: 'Start game' }))

    expect(screen.getByRole('heading', { name: /Get ready/i })).toBeInTheDocument()
    vi.useFakeTimers()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Start Get Ready' })); await Promise.resolve() })
    for (let second = 0; second < 3; second += 1) {
      await act(async () => { await vi.advanceTimersByTimeAsync(1_000) })
    }

    const firstWord = charadesStore.getState().session?.currentCard?.word
    expect(firstWord).toBeTruthy()
    expect(screen.getByRole('main')).toHaveAttribute('data-surface', 'active-board')
    expect(screen.getByTestId('charades-prompt')).toHaveAttribute('data-surface', 'prompt-card')
    expect(screen.getByTestId('charades-timer')).toHaveAttribute('data-state', 'steady')
    expect(screen.getByTestId('charades-timer')).toHaveAccessibleName('60 seconds remaining')
    expect(screen.getByRole('button', { name: 'Abort game' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Correct' })).toHaveAttribute('data-outcome', 'correct')
    expect(screen.getByRole('button', { name: 'Pass' })).toHaveAttribute('data-outcome', 'pass')
    fireEvent.click(screen.getByRole('button', { name: 'Correct' }))
    expect(charadesStore.getState().session?.currentEvents).toHaveLength(1)
    expect(screen.getByRole('status')).toHaveTextContent('Correct!')
    expect(screen.getByRole('status')).toHaveAttribute('data-state', 'correct')
    await act(async () => { await vi.advanceTimersByTimeAsync(160) })
    fireEvent.click(screen.getByRole('button', { name: 'Pass' }))
    expect(screen.getByRole('status')).toHaveTextContent('Passed')
    expect(screen.getByRole('status')).toHaveAttribute('data-state', 'pass')

    await act(async () => { await vi.advanceTimersByTimeAsync(60_000) })
    expect(screen.getByRole('heading', { name: 'Round recap' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveAttribute('data-surface', 'score-sheet')
    expect(screen.getByText(firstWord!)).toBeInTheDocument()
    expect(screen.getByText('1 point')).toBeInTheDocument()
    expect(screen.getByLabelText('Completed turn stats')).toHaveTextContent('1 correct')
    expect(screen.getByLabelText('Completed turn stats')).toHaveTextContent('1 pass')
    expect(screen.getByRole('list', { name: 'Round word results' })).toHaveAttribute('data-surface', 'word-results')
    expect(screen.getByRole('list', { name: 'Round word results' }).querySelector('[data-state="correct"]')).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Round word results' }).querySelector('[data-state="pass"]')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play another round' })).toHaveAttribute('data-rank', 'primary')
    expect(screen.getByRole('button', { name: 'Return to sessions' })).toHaveAttribute('data-rank', 'secondary')
  })

  it('wraps long recap items and keeps next-round and finish actions distinct', async () => {
    const longWord = 'IntergalacticMarshmallowCatapultChampionshipFinale'
    const base = createCharadesSession({
      ...henyoSettings,
      mode: 'classic',
      durationSeconds: 60,
      players: [{ id: 'p1', name: 'Alex' }, { id: 'p2', name: 'Blair' }],
    }, [{ word: longWord, category: 'other' }, { word: 'Moon', category: 'other' }])
    const session: CharadesSession = {
      ...base,
      phase: 'ROUND_SUMMARY',
      turnSummaries: [{
        teamId: null,
        teamName: null,
        holderName: 'Alex',
        holderPlayerId: 'p1',
        score: 1,
        events: [
          { type: 'card', key: 'long', word: longWord, category: 'other', outcome: 'correct', occurredAtMs: 1 },
          { type: 'card', key: 'moon', word: 'Moon', category: 'other', outcome: 'pass', occurredAtMs: 2 },
        ],
        activeDurationMs: 60_000,
        statsRecorded: false,
      }],
    }
    charadesStore.setState({ session })
    const onExit = vi.fn()
    const user = userEvent.setup()
    render(<RoundSummaryScreen session={session} onExit={onExit} />)

    expect(screen.getByText(longWord)).toHaveAttribute('data-wrap', 'anywhere')
    await user.click(screen.getByRole('button', { name: 'Play another round' }))
    expect(charadesStore.getState().session?.phase).toBe('GET_READY')
    await user.click(screen.getByRole('button', { name: 'Return to sessions' }))
    expect(onExit).toHaveBeenCalledTimes(1)
  })

  it('keeps Henyo answer buttons separate from scoring and applies a five-second foul', async () => {
    const active = beginTurn(createCharadesSession(henyoSettings, [
      { word: 'Adobo', category: 'food' },
      { word: 'Balut', category: 'food' },
    ], () => 0.99), Date.now())
    charadesStore.setState({ session: active })
    appStore.setState({ activeGameId: 'charades' })
    const user = userEvent.setup()
    render(<App />)
    const cardToken = charadesStore.getState().session!.currentCardToken
    const deadline = charadesStore.getState().session!.deadlineMs

    await user.click(screen.getByRole('button', { name: 'Oo / Yes' }))
    expect(charadesStore.getState().session?.currentEvents).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Foul (-5s)' }))

    expect(charadesStore.getState().session?.currentCardToken).toBe(cardToken)
    expect(charadesStore.getState().session?.deadlineMs).toBe(deadline! - 5_000)
    expect(charadesStore.getState().session?.currentEvents).toEqual([
      expect.objectContaining({ type: 'foul', seconds: -5 }),
    ])
    expect(screen.getByRole('status')).toHaveTextContent('Foul −5 seconds')
    expect(screen.getByRole('status')).toHaveAttribute('data-state', 'foul')
  })

  it('confirms aborting an unfinished turn and keeps the saved session', async () => {
    charadesStore.getState().createSession('Guess Crew')
    charadesStore.getState().startSession({
      ...henyoSettings,
      players: [{ id: 'p1', name: 'Alex' }, { id: 'p2', name: 'Blair' }],
    }, [
      { word: 'Adobo', category: 'food' },
      { word: 'Balut', category: 'food' },
    ])
    appStore.setState({ activeGameId: 'charades' })
    const sessionId = charadesStore.getState().activeSessionId!
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Abort game' }))
    expect(screen.getByRole('dialog', { name: 'Abort this game?' })).toBeInTheDocument()
    await user.click(screen.getByRole('dialog').querySelector('.button--danger') as HTMLButtonElement)

    expect(charadesStore.getState().session).toBeNull()
    expect(charadesStore.getState().sessionsById[sessionId]).toBeDefined()
    expect(screen.getByRole('heading', { name: 'Forehead Charades sessions' })).toBeInTheDocument()
  })

  it('collects two relay rosters and names the first rotating holder', async () => {
    const user = userEvent.setup()
    render(<App />)
    await openNewSession(user)
    await user.click(screen.getByRole('radio', { name: /Team Relay/i }))
    await user.clear(screen.getByLabelText('Team 1 name')); await user.type(screen.getByLabelText('Team 1 name'), 'Molds')
    await user.clear(screen.getByLabelText('Player 1 name')); await user.type(screen.getByLabelText('Player 1 name'), 'Alex')
    await user.clear(screen.getByLabelText('Player 2 name')); await user.type(screen.getByLabelText('Player 2 name'), 'Blair')
    await user.click(screen.getByRole('button', { name: 'Add player' }))
    await user.clear(screen.getByLabelText('Player 3 name')); await user.type(screen.getByLabelText('Player 3 name'), 'Casey')
    await user.click(screen.getByRole('button', { name: 'Add player' }))
    await user.clear(screen.getByLabelText('Player 4 name')); await user.type(screen.getByLabelText('Player 4 name'), 'Devon')
    await user.clear(screen.getByLabelText('Team 2 name')); await user.type(screen.getByLabelText('Team 2 name'), 'Spores')
    await user.selectOptions(screen.getByLabelText('Relay rounds'), '3')
    await user.click(screen.getByRole('button', { name: 'Start game' }))

    expect(screen.getByRole('heading', { name: 'Get ready, Alex' })).toBeInTheDocument()
    expect(screen.getByText('Molds')).toBeInTheDocument()
  })

  it('supports keyboard fallback for pass and correct', () => {
    const classic: CharadesSettings = { ...henyoSettings, mode: 'classic', durationSeconds: 60, henyoTapAnswersEnabled: false }
    charadesStore.setState({ session: beginTurn(createCharadesSession(classic, [
      { word: 'Adobo', category: 'food' },
      { word: 'Balut', category: 'food' },
    ], () => 0.99), Date.now()) })
    appStore.setState({ activeGameId: 'charades' })
    render(<App />)

    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    fireEvent.keyDown(window, { key: 'ArrowRight' })

    expect(charadesStore.getState().session?.currentEvents.map((event) => event.type === 'card' ? event.outcome : event.type)).toEqual(['pass', 'correct'])
  })

  it.each([
    ['tracked', 'p1'],
    ['legacy', null],
  ] as const)('shows the %s relay summary variant and returns to sessions', async (variant, holderPlayerId) => {
    const relaySettings: CharadesSettings = {
      ...henyoSettings,
      mode: 'team-relay',
      durationSeconds: 60,
      players: [{ id: 'p1', name: 'Alex' }, { id: 'p2', name: 'Blair' }],
      teams: [
        { id: 't1', name: 'Molds', members: ['Alex'], memberPlayerIds: ['p1'] },
        { id: 't2', name: 'Spores', members: ['Blair'], memberPlayerIds: ['p2'] },
      ],
      relayRounds: 3,
    }
    const base = createCharadesSession(relaySettings, [{ word: 'Moon', category: 'other' }, { word: 'Star', category: 'other' }])
    const session: CharadesSession = {
      ...base,
      phase: 'SESSION_SUMMARY',
      teamTurnCounts: [3, 3],
      turnSummaries: [{
        teamId: 't1', teamName: 'Molds', holderName: 'Alex', holderPlayerId,
        score: 2, events: [], activeDurationMs: 60_000, statsRecorded: holderPlayerId !== null,
      }, {
        teamId: 't2', teamName: 'Spores', holderName: 'Blair', holderPlayerId: variant === 'tracked' ? 'p2' : null,
        score: 1, events: [], activeDurationMs: 60_000, statsRecorded: variant === 'tracked',
      }],
    }
    const onExit = vi.fn()
    const user = userEvent.setup()
    render(<SessionSummaryScreen session={session} onExit={onExit} />)

    expect(screen.getByRole('main')).toHaveAttribute('data-surface', 'final-scoreboard')
    expect(screen.getByRole('status')).toHaveAttribute('data-state', variant)
    expect(screen.getByText('Molds').closest('article')).toHaveAttribute('data-rank', 'leader')
    expect(screen.getByText('Spores').closest('article')).toHaveAttribute('data-rank', 'runner-up')
    await user.click(screen.getByRole('button', { name: 'Return to sessions' }))
    expect(onExit).toHaveBeenCalledTimes(1)
  })
})
