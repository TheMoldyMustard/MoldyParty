import 'fake-indexeddb/auto'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../../App'
import { createRound } from '../../domain/game'
import type { GameSetupInput } from '../../domain/types'
import { gameStore } from '../../store/gameStore'
import { packRepository } from '../packs/packDb'
import DiscussionScreen from './DiscussionScreen'
import type { ImpostorAudioController } from './useImpostorAudio'
import PassDeviceMask from './PassDeviceMask'

function recordingImpostorAudio() {
  const events: string[] = []
  const controller: ImpostorAudioController = {
    async startRound() { events.push('round-start') },
    async handoff() { events.push('handoff') },
    async discussionStarted() { events.push('discussion-start') },
    tickDiscussion(second) { events.push(`tick-${second}`) },
    async votingStarted() { events.push('voting-start') },
    async voteLocked() { events.push('vote-locked') },
    async roundResult() { events.push('round-result') },
    setEnabled(enabled) { events.push(`enabled-${enabled}`) },
    resetRound() { events.push('reset') },
    async stop() {},
  }
  return { controller, events }
}

async function openConfiguredLobby(impostorAudioController?: ImpostorAudioController) {
  const user = userEvent.setup()
  render(<App impostorAudioController={impostorAudioController} />)
  await user.click(screen.getByRole('button', { name: /open impostor/i }))
  await user.click(screen.getByRole('button', { name: 'Create new session' }))
  await user.type(screen.getByLabelText('Session name'), 'Session 1')
  await user.click(screen.getByRole('button', { name: 'Set up session' }))
  const nameInputs = screen.getAllByLabelText(/player \d+ name/i)
  await user.clear(nameInputs[0]); await user.type(nameInputs[0], 'Alex')
  await user.clear(nameInputs[1]); await user.type(nameInputs[1], 'Blair')
  await user.clear(nameInputs[2]); await user.type(nameInputs[2], 'Casey')
  return user
}

async function revealAndConfirm(user: ReturnType<typeof userEvent.setup>, playerName: string) {
  expect(screen.getByRole('heading', { name: `Pass to ${playerName}` })).toBeInTheDocument()
  const reveal = screen.getByRole('button', { name: /drag up to reveal/i })
  fireEvent.pointerDown(reveal, { pointerId: 1, clientY: 300, clientX: 100 })
  fireEvent.pointerMove(reveal, { pointerId: 1, clientY: 230, clientX: 100 })
  expect(screen.getByTestId('private-role')).toBeInTheDocument()
  fireEvent.pointerUp(reveal, { pointerId: 1, clientY: 230, clientX: 100 })
  expect(screen.getByTestId('private-role')).toHaveAttribute('aria-hidden', 'true')
  await user.click(screen.getByRole('button', { name: /seen my role/i }))
}

describe('Impostor game interface', () => {
  beforeEach(() => {
    localStorage.clear()
    gameStore.setState({
      setup: null,
      game: null,
      sessionsById: {},
      activeSessionId: null,
      pendingSessionName: null,
      pendingVote: undefined,
      isVoteReady: false,
      pendingOutlierGuess: '',
      isOutlierGuessReady: false,
      lobbyIntent: 'default',
    })
  })

  it('keeps shared handoffs private while both voting paths stay reachable', () => {
    render(
      <PassDeviceMask
        playerName="Alex"
        eyebrow="Private vote"
        actionLabel="Start private vote"
        onReady={() => undefined}
        secondaryActionLabel="Proceed to Group Vote"
        onSecondaryAction={() => undefined}
        round={2}
      />,
    )

    const handoff = screen.getByRole('main')
    expect(handoff).toHaveAttribute('data-surface', 'face-down-card')
    expect(handoff).not.toHaveTextContent('Moon')
    expect(screen.getByRole('button', { name: 'Start private vote' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Proceed to Group Vote' })).toBeVisible()
  })

  it('edits players and blocks invalid setup', async () => {
    const user = await openConfiguredLobby()
    await user.click(screen.getByRole('button', { name: 'Add player' }))
    expect(screen.getAllByLabelText(/player \d+ name/i)).toHaveLength(4)
    await user.click(screen.getByRole('button', { name: 'Remove player 4' }))

    const inputs = screen.getAllByLabelText(/player \d+ name/i)
    await user.clear(inputs[2])
    await user.type(inputs[2], 'alex')
    await user.click(screen.getByRole('button', { name: 'Start secret round' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Player names must be unique.')
  })

  it('keeps unfinished setup while visiting custom pack management', async () => {
    const user = await openConfiguredLobby()
    await user.click(screen.getByRole('button', { name: 'Manage custom packs' }))
    await user.click(screen.getByRole('button', { name: '← Back to setup' }))

    expect(screen.getByLabelText('Player 1 name')).toHaveValue('Alex')
    expect(screen.getByLabelText('Player 2 name')).toHaveValue('Blair')
    expect(screen.getByLabelText('Player 3 name')).toHaveValue('Casey')
  })

  it('does not offer a word-only custom pack in Impostor setup', async () => {
    await packRepository.put({
      id: 'charades-only-test-pack',
      packName: 'Charades Only Test',
      category: 'Custom',
      source: 'custom',
      items: [{ word: 'Balut', charadesOnly: true }],
    })

    await openConfiguredLobby()

    await waitFor(() => {
      expect(screen.queryByRole('radio', { name: /Charades Only Test/i })).not.toBeInTheDocument()
    })
    await packRepository.delete('charades-only-test-pack')
  })

  it('offers optional Jester and Outlier roles with Outlier hints off by default', async () => {
    const user = await openConfiguredLobby()

    expect(screen.getByLabelText('Jester')).not.toBeChecked()
    expect(screen.getByLabelText('Outlier')).not.toBeChecked()
    expect(screen.getByLabelText('Give Outlier a hint')).toBeDisabled()

    await user.click(screen.getByLabelText('Outlier'))
    expect(screen.getByLabelText('Give Outlier a hint')).not.toBeDisabled()
    expect(screen.getByLabelText('Give Outlier a hint')).not.toBeChecked()
  })

  it('uses tabletop setup surfaces for long packs, rule states, and errors', async () => {
    const longPackName = 'A Very Long Family Category Name That Still Fits On Its Tile'
    await packRepository.put({
      id: 'long-tabletop-pack',
      packName: longPackName,
      category: 'Custom',
      source: 'custom',
      items: [{ word: 'Moon', hint: 'Orbit' }],
    })
    const user = await openConfiguredLobby()

    expect(screen.getByRole('region', { name: 'Who’s playing?' })).toHaveAttribute('data-surface', 'setup-card')
    expect(screen.getByRole('region', { name: 'Pick a category' })).toHaveAttribute('data-surface', 'setup-card')
    expect(screen.getByRole('region', { name: 'Round rules' })).toHaveAttribute('data-surface', 'setup-card')
    expect(screen.getByRole('group', { name: 'Roles' })).toHaveAttribute('data-surface', 'rule-card')
    expect(screen.getByRole('group', { name: 'Hints' })).toHaveAttribute('data-surface', 'rule-card')
    expect(screen.getByRole('group', { name: 'Discussion' })).toHaveAttribute('data-surface', 'rule-card')
    expect(screen.getByRole('group', { name: 'Voting' })).toHaveAttribute('data-surface', 'rule-card')

    const longPack = await screen.findByRole('radio', { name: new RegExp(longPackName) })
    expect(longPack.closest('label')).toHaveAttribute('data-surface', 'category-tile')
    await user.click(longPack)
    expect(longPack.closest('label')).toHaveAttribute('data-selected', 'true')
    expect(screen.getByLabelText('Give Outlier a hint').closest('label')).toHaveAttribute('data-state', 'disabled')

    const inputs = screen.getAllByLabelText(/player \d+ name/i)
    await user.clear(inputs[2])
    await user.type(inputs[2], 'Alex')
    await user.click(screen.getByRole('button', { name: 'Start secret round' }))
    expect(screen.getByRole('alert')).toHaveAttribute('data-tone', 'danger')

    await packRepository.delete('long-tabletop-pack')
  })

  it('blocks a setup that leaves no word-knowing Innocent', async () => {
    const user = await openConfiguredLobby()
    await user.click(screen.getByLabelText('Jester'))
    await user.click(screen.getByLabelText('Outlier'))
    await user.click(screen.getByRole('button', { name: 'Start secret round' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Leave at least one player as an Innocent.')
  })

  it('reveals special-role goals without exposing the secret word', async () => {
    const setup: GameSetupInput = {
      playerNames: ['Alex', 'Blair', 'Casey', 'Devon', 'Emery'],
      impostorCount: 1,
      pack: {
        id: 'special-test',
        packName: 'Special Test',
        category: 'Test',
        source: 'builtIn',
        items: [{ word: 'Moon', hint: 'Orbit' }],
      },
      hintsEnabled: true,
      jesterEnabled: true,
      outlierEnabled: true,
      outlierHintsEnabled: true,
      absoluteVotingEnabled: false,
      discussionDurationSeconds: null,
    }
    gameStore.setState({ game: createRound(setup, () => 0), setup })
    const user = userEvent.setup()
    render(<App />)

    await revealAndConfirm(user, 'Alex')
    await revealAndConfirm(user, 'Blair')

    const jesterReveal = screen.getByRole('button', { name: /drag up to reveal/i })
    fireEvent.pointerDown(jesterReveal, { pointerId: 1, clientY: 300, clientX: 100 })
    fireEvent.pointerMove(jesterReveal, { pointerId: 1, clientY: 230, clientX: 100 })
    expect(screen.getByTestId('private-role')).toHaveTextContent('Jester')
    expect(screen.getByTestId('private-role')).toHaveTextContent('Get yourself voted out')
    expect(screen.getByTestId('private-role')).not.toHaveTextContent('Moon')
    fireEvent.pointerUp(jesterReveal, { pointerId: 1, clientY: 230, clientX: 100 })
    expect(screen.getByTestId('private-role')).toHaveAttribute('aria-hidden', 'true')
    await user.click(screen.getByRole('button', { name: /seen my role/i }))

    const outlierReveal = screen.getByRole('button', { name: /drag up to reveal/i })
    fireEvent.pointerDown(outlierReveal, { pointerId: 1, clientY: 300, clientX: 100 })
    fireEvent.pointerMove(outlierReveal, { pointerId: 1, clientY: 230, clientX: 100 })
    expect(screen.getByTestId('private-role')).toHaveTextContent('Outlier')
    expect(screen.getByTestId('private-role')).toHaveTextContent('Guess the secret word after voting')
    expect(screen.getByTestId('private-role')).toHaveTextContent('Hint: Orbit')
    expect(screen.getByTestId('private-role')).not.toHaveTextContent('Moon')
    fireEvent.pointerUp(outlierReveal, { pointerId: 1, clientY: 230, clientX: 100 })
    expect(screen.getByTestId('private-role')).toHaveAttribute('aria-hidden', 'true')
  })

  it('masks a revealed role when focus leaves the reveal control', async () => {
    const user = await openConfiguredLobby()
    await user.click(screen.getByRole('button', { name: 'Start secret round' }))
    const reveal = screen.getByRole('button', { name: /drag up to reveal/i })
    const card = screen.getByTestId('reveal-card')

    expect(card).toHaveAttribute('data-surface', 'physical-card')
    expect(card).toHaveAttribute('data-state', 'face-down')
    expect(screen.getByTestId('private-role')).toHaveAttribute('data-side', 'face')
    expect(reveal).toHaveAttribute('data-side', 'cover')

    fireEvent.keyDown(reveal, { key: ' ' })
    expect(card).toHaveAttribute('data-state', 'face-up')
    fireEvent.blur(reveal)
    expect(card).toHaveAttribute('data-state', 'face-down')
    expect(screen.getByTestId('private-role')).toHaveAttribute('aria-hidden', 'true')
  })

  it('wraps an extra-long secret inside the face-up role card', () => {
    const longSecret = 'IntergalacticMarshmallowCatapultChampionshipFinale'
    const setup: GameSetupInput = {
      playerNames: ['Alex', 'Blair', 'Casey'],
      impostorCount: 1,
      pack: { id: 'long-secret', packName: 'Long Secret', category: 'Test', source: 'builtIn', items: [{ word: longSecret, hint: 'A very long clue' }] },
      hintsEnabled: false,
      jesterEnabled: false,
      outlierEnabled: false,
      outlierHintsEnabled: false,
      absoluteVotingEnabled: false,
      discussionDurationSeconds: null,
    }
    const game = createRound(setup, () => 0)
    game.currentRevealIndex = game.players.findIndex((player) => player.role === 'INNOCENT')
    gameStore.setState({ game, setup })
    render(<App />)

    const reveal = screen.getByRole('button', { name: /drag up to reveal/i })
    fireEvent.keyDown(reveal, { key: 'Enter' })
    expect(screen.getByText(longSecret)).toHaveAttribute('data-wrap', 'anywhere')
    fireEvent.keyUp(reveal, { key: 'Enter' })
    expect(screen.getByTestId('reveal-card')).toHaveAttribute('data-state', 'face-down')
  })

  it('only reveals after an upward drag crosses the gesture threshold', async () => {
    const user = await openConfiguredLobby()
    await user.click(screen.getByRole('button', { name: 'Start secret round' }))
    const reveal = screen.getByRole('button', { name: /drag up to reveal/i })

    fireEvent.pointerDown(reveal, { pointerId: 1, clientY: 300, clientX: 100 })
    fireEvent.pointerMove(reveal, { pointerId: 1, clientY: 260, clientX: 100 })
    expect(screen.getByTestId('private-role')).toHaveAttribute('aria-hidden', 'true')
    fireEvent.pointerUp(reveal, { pointerId: 1, clientY: 260, clientX: 100 })

    fireEvent.pointerDown(reveal, { pointerId: 2, clientY: 300, clientX: 100 })
    fireEvent.pointerMove(reveal, { pointerId: 2, clientY: 330, clientX: 100 })
    expect(screen.getByTestId('private-role')).toHaveAttribute('aria-hidden', 'true')
    fireEvent.pointerUp(reveal, { pointerId: 2, clientY: 330, clientX: 100 })

    fireEvent.pointerDown(reveal, { pointerId: 3, clientY: 300, clientX: 100 })
    fireEvent.pointerMove(reveal, { pointerId: 3, clientY: 230, clientX: 100 })
    expect(screen.getByTestId('reveal-card')).toHaveAttribute('data-state', 'face-up')
    fireEvent.pointerCancel(reveal, { pointerId: 3 })
    expect(screen.getByTestId('reveal-card')).toHaveAttribute('data-state', 'face-down')
    expect(screen.getByTestId('private-role')).toHaveAttribute('aria-hidden', 'true')
  })

  it('collects the Outlier guess behind a private hand-off before showing results', async () => {
    const setup: GameSetupInput = {
      playerNames: ['Alex', 'Blair', 'Casey', 'Devon'],
      impostorCount: 1,
      pack: {
        id: 'outlier-test',
        packName: 'Outlier Test',
        category: 'Test',
        source: 'builtIn',
        items: [{ word: 'Moon', hint: 'Orbit' }],
      },
      hintsEnabled: true,
      jesterEnabled: false,
      outlierEnabled: true,
      outlierHintsEnabled: false,
      absoluteVotingEnabled: false,
      discussionDurationSeconds: null,
    }
    const game = createRound(setup, () => 0)
    gameStore.setState({
      setup,
      game: {
        ...game,
        phase: 'OUTLIER_GUESS',
        voteResult: {
          counts: { 'player-1': 0, 'player-2': 3, 'player-3': 0, 'player-4': 1 },
          topCandidateIds: ['player-2'],
          eliminatedPlayerId: 'player-2',
          isTie: false,
        },
      },
    })
    const user = userEvent.setup()
    render(<App />)

    expect(screen.getByRole('heading', { name: 'Pass to Casey' })).toBeInTheDocument()
    expect(screen.queryByText('Moon')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'I’m Casey' }))

    const guessInput = screen.getByLabelText('Your word guess')
    expect(screen.getByRole('form', { name: 'Outlier secret-word guess' })).toHaveAttribute('data-surface', 'guess-card')
    expect(screen.getByRole('form', { name: 'Outlier secret-word guess' })).toHaveAttribute('data-state', 'empty')
    expect(screen.getByRole('button', { name: 'Lock in guess' })).toBeDisabled()
    expect(screen.queryByText('Moon')).not.toBeInTheDocument()
    await user.type(guessInput, 'Moon')
    expect(screen.getByRole('form', { name: 'Outlier secret-word guess' })).toHaveAttribute('data-state', 'ready')
    await user.keyboard('{Enter}')

    expect(screen.getByRole('heading', { name: 'Blair was voted out' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveAttribute('data-surface', 'verdict')
  })

  it('plays a full private round through voting and result reveal', async () => {
    const audio = recordingImpostorAudio()
    const user = await openConfiguredLobby(audio.controller)
    expect(screen.getByRole('checkbox', { name: 'Sound' })).toBeChecked()
    await user.click(screen.getByRole('checkbox', { name: 'Sound' }))
    expect(screen.getByRole('checkbox', { name: 'Sound' })).not.toBeChecked()
    await user.click(screen.getByRole('checkbox', { name: 'Sound' }))
    await user.click(screen.getByRole('button', { name: 'Start secret round' }))

    await revealAndConfirm(user, 'Alex')
    await revealAndConfirm(user, 'Blair')
    await revealAndConfirm(user, 'Casey')

    expect(screen.getByRole('heading', { name: 'Discussion time' })).toBeInTheDocument()
    const discussionGame = gameStore.getState().game!
    const starter = discussionGame.players.find((player) => player.id === discussionGame.discussionStarterPlayerId)!
    expect(screen.getByText(`${starter.name} starts the discussion`)).toBeInTheDocument()
    expect(screen.getByText('03:00')).toBeInTheDocument()
    expect(screen.getByTestId('discussion-timer')).toHaveAttribute('data-surface', 'timer-tile')
    expect(screen.getByTestId('discussion-timer')).toHaveAttribute('data-state', 'running')
    expect(screen.getByRole('note', { name: 'Discussion prompts' })).toHaveAttribute('data-surface', 'hint-card')
    expect(screen.getByRole('button', { name: 'Proceed to voting' })).toHaveAttribute('data-action', 'primary')
    await user.click(screen.getByRole('button', { name: 'Pause timer' }))
    expect(screen.getByRole('button', { name: 'Resume timer' })).toBeInTheDocument()
    expect(screen.getByTestId('discussion-timer')).toHaveAttribute('data-state', 'paused')
    gameStore.setState({ discussionRemainingSeconds: 0, isDiscussionTimerRunning: false })
    await waitFor(() => expect(screen.getByTestId('discussion-timer')).toHaveAttribute('data-state', 'stopped'))
    await user.click(screen.getByRole('button', { name: 'Proceed to voting' }))

    for (const [voter, target] of [['Alex', 'Blair'], ['Blair', 'Alex'], ['Casey', 'Blair']] as const) {
      expect(screen.getByRole('heading', { name: `Pass to ${voter}` })).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: `I’m ${voter}` }))
      const ballot = screen.getByRole('group', { name: 'Vote for up to 1 player' })
      expect(ballot).toHaveAttribute('data-surface', 'ballot-board')
      expect(within(ballot).queryByRole('button', { name: voter })).not.toBeInTheDocument()
      const skipButton = within(ballot).getByRole('button', { name: 'Skip vote' })
      expect(skipButton).toHaveAttribute('aria-pressed', 'false')
      expect(skipButton).toHaveAttribute('data-kind', 'skip')
      const targetButton = within(ballot).getByRole('button', { name: target })
      expect(targetButton).toHaveAttribute('aria-pressed', 'false')
      expect(targetButton).toHaveAttribute('data-state', 'unselected')
      await user.click(targetButton)
      expect(targetButton).toHaveAttribute('aria-pressed', 'true')
      expect(targetButton).toHaveAttribute('data-state', 'selected')
      await user.click(screen.getByRole('button', { name: 'Lock in vote' }))
    }

    expect(screen.getByRole('heading', { name: 'Blair was voted out' })).toBeInTheDocument()
    expect(screen.getByText(/secret word/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Play again' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Group Vote' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Change category' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Return to sessions' })).toBeInTheDocument()
    expect(audio.events).toEqual([
      'enabled-false',
      'enabled-true',
      'round-start',
      'handoff',
      'handoff',
      'discussion-start',
      'voting-start',
      'vote-locked',
      'vote-locked',
      'round-result',
    ])
  })

  it.each([undefined, 'missing-player'])('keeps the discussion usable when a saved starter id is %s', (discussionStarterPlayerId) => {
    const setup: GameSetupInput = {
      playerNames: ['Alex', 'Blair', 'Casey'],
      impostorCount: 1,
      pack: {
        id: 'discussion-fallback',
        packName: 'Discussion Fallback',
        category: 'Test',
        source: 'builtIn',
        items: [{ word: 'Moon', hint: 'Orbit' }],
      },
      hintsEnabled: true,
      jesterEnabled: false,
      outlierEnabled: false,
      outlierHintsEnabled: false,
      absoluteVotingEnabled: false,
      discussionDurationSeconds: null,
    }
    gameStore.setState({
      setup,
      game: {
        ...createRound(setup, () => 0),
        phase: 'DISCUSSION',
        discussionStarterPlayerId,
      },
    })

    render(<DiscussionScreen audio={recordingImpostorAudio().controller} />)

    expect(screen.getByRole('heading', { name: 'Discussion time' })).toBeInTheDocument()
    expect(screen.queryByText(/starts the discussion/)).not.toBeInTheDocument()
    expect(screen.getByTestId('discussion-timer')).toHaveAttribute('data-state', 'open')
    expect(screen.getByRole('button', { name: 'Proceed to voting' })).toHaveAttribute('data-action', 'primary')
  })

  it('sounds each final discussion second only while the timer is running', () => {
    const audio = recordingImpostorAudio()
    const setup: GameSetupInput = {
      playerNames: ['Alex', 'Blair', 'Casey'],
      impostorCount: 1,
      pack: { id: 'timer-sound', packName: 'Timer Sound', category: 'Test', source: 'builtIn', items: [{ word: 'Moon', hint: 'Orbit' }] },
      hintsEnabled: true,
      jesterEnabled: false,
      outlierEnabled: false,
      outlierHintsEnabled: false,
      absoluteVotingEnabled: false,
      discussionDurationSeconds: 10,
    }
    gameStore.setState({
      setup,
      game: { ...createRound(setup, () => 0), phase: 'DISCUSSION' },
      discussionRemainingSeconds: 10,
      discussionDeadlineMs: Date.now() + 10_000,
      isDiscussionTimerRunning: true,
    })

    render(<DiscussionScreen audio={audio.controller} />)
    expect(audio.events).toEqual(['tick-10'])

    act(() => gameStore.setState({ discussionRemainingSeconds: 9, discussionDeadlineMs: Date.now() + 9_000 }))
    expect(audio.events).toEqual(['tick-10', 'tick-9'])

    act(() => gameStore.setState({ discussionRemainingSeconds: 8, isDiscussionTimerRunning: false }))
    expect(audio.events).toEqual(['tick-10', 'tick-9'])
  })

  it('uses one collective Group Vote without passing the device', async () => {
    const user = await openConfiguredLobby()
    expect(screen.getByLabelText('Group Vote')).not.toBeChecked()
    await user.click(screen.getByLabelText('Group Vote'))
    await user.click(screen.getByRole('button', { name: 'Start secret round' }))

    await revealAndConfirm(user, 'Alex')
    await revealAndConfirm(user, 'Blair')
    await revealAndConfirm(user, 'Casey')
    await user.click(screen.getByRole('button', { name: 'Proceed to voting' }))

    expect(screen.queryByRole('heading', { name: 'Pass to Alex' })).not.toBeInTheDocument()
    expect(screen.getByText(/Everyone chooses together/)).toBeInTheDocument()
    const firstChoice = screen.getByRole('button', { name: 'Alex' })
    const groupChoice = screen.getByRole('button', { name: 'Blair' })
    await user.click(firstChoice)
    expect(firstChoice).toHaveAttribute('aria-pressed', 'true')
    await user.click(groupChoice)
    expect(firstChoice).toHaveAttribute('aria-pressed', 'false')
    expect(groupChoice).toHaveAttribute('aria-pressed', 'true')
    expect(groupChoice).toHaveAttribute('data-state', 'selected')
    await user.click(screen.getByRole('button', { name: 'Decide the vote' }))

    expect(screen.getByRole('heading', { name: 'Blair was voted out' })).toBeInTheDocument()
  })

  it('keeps two selected ballot tiles visibly and semantically pressed', async () => {
    const setup: GameSetupInput = {
      playerNames: ['Alex', 'Blair', 'Casey', 'Devon', 'Emery'],
      impostorCount: 2,
      pack: { id: 'multi-vote', packName: 'Multi Vote', category: 'Test', source: 'builtIn', items: [{ word: 'Moon', hint: 'Orbit' }] },
      hintsEnabled: true,
      jesterEnabled: false,
      outlierEnabled: false,
      outlierHintsEnabled: false,
      absoluteVotingEnabled: true,
      discussionDurationSeconds: null,
    }
    gameStore.setState({
      setup,
      game: { ...createRound(setup, () => 0), phase: 'VOTING' },
      pendingVote: [],
      isVoteReady: true,
    })
    const user = userEvent.setup()
    render(<App />)
    const ballot = screen.getByRole('group', { name: 'Vote for up to 2 players' })
    const alex = within(ballot).getByRole('button', { name: 'Alex' })
    const blair = within(ballot).getByRole('button', { name: 'Blair' })

    await user.click(alex)
    await user.click(blair)
    expect(alex).toHaveAttribute('aria-pressed', 'true')
    expect(blair).toHaveAttribute('aria-pressed', 'true')
    expect(alex).toHaveAttribute('data-state', 'selected')
    expect(blair).toHaveAttribute('data-state', 'selected')
  })

  it('can switch to Group Vote from the private voting handoff', async () => {
    const user = await openConfiguredLobby()
    await user.click(screen.getByRole('button', { name: 'Start secret round' }))
    await revealAndConfirm(user, 'Alex')
    await revealAndConfirm(user, 'Blair')
    await revealAndConfirm(user, 'Casey')
    await user.click(screen.getByRole('button', { name: 'Proceed to voting' }))

    expect(screen.getByRole('button', { name: 'Proceed to Group Vote' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Proceed to Group Vote' }))

    expect(screen.queryByRole('heading', { name: 'Pass to Alex' })).not.toBeInTheDocument()
    expect(screen.getByText(/Everyone chooses together/)).toBeInTheDocument()
  })

  it('reveals every player role and each special-role outcome at round end', () => {
    const audio = recordingImpostorAudio()
    const setup: GameSetupInput = {
      playerNames: ['Alex', 'Blair', 'Casey', 'Devon', 'Emery'],
      impostorCount: 1,
      pack: {
        id: 'result-test',
        packName: 'Result Test',
        category: 'Test',
        source: 'builtIn',
        items: [{ word: 'Moon', hint: 'Orbit' }],
      },
      hintsEnabled: true,
      jesterEnabled: true,
      outlierEnabled: true,
      outlierHintsEnabled: false,
      absoluteVotingEnabled: false,
      discussionDurationSeconds: null,
    }
    const game = createRound(setup, () => 0)
    gameStore.setState({
      setup,
      game: {
        ...game,
        phase: 'GAME_OVER',
        voteResult: {
          counts: { 'player-1': 0, 'player-2': 0, 'player-3': 4, 'player-4': 0, 'player-5': 1 },
          topCandidateIds: ['player-3'],
          eliminatedPlayerId: 'player-3',
          isTie: false,
        },
        outlierGuesses: [{ playerId: 'player-4', guess: 'Moon', isCorrect: true }],
      },
    })

    render(<App impostorAudioController={audio.controller} />)

    expect(screen.getByRole('main')).toHaveAttribute('data-surface', 'result-board')
    expect(screen.getByTestId('result-decoration')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByRole('heading', { name: 'Casey was voted out' })).toHaveAttribute('data-level', 'result-title')
    expect(screen.getByText('Casey won as Jester').closest('article')).toHaveAttribute('data-state', 'win')
    expect(screen.getByText('Devon won as Outlier').closest('article')).toHaveAttribute('data-state', 'win')
    expect(screen.getByText('Guess: Moon')).toBeInTheDocument()
    const roster = screen.getByRole('list', { name: 'Player roles' })
    expect(roster).toHaveAttribute('data-surface', 'role-roster')
    expect(roster).toHaveTextContent('AlexInnocent')
    expect(roster).toHaveTextContent('BlairImpostor')
    expect(roster).toHaveTextContent('CaseyJesterVoted out')
    expect(roster).toHaveTextContent('DevonOutlier')
    expect(roster).toHaveTextContent('EmeryInnocent')
    expect(audio.events).toEqual([])
    expect(screen.getByRole('button', { name: 'Play again' })).toHaveAttribute('data-rank', 'primary')
    expect(screen.getByRole('button', { name: 'Group Vote' })).toHaveAttribute('data-rank', 'secondary')
    expect(screen.getByRole('button', { name: 'Change category' })).toHaveAttribute('data-rank', 'secondary')
    expect(screen.getByRole('button', { name: 'Return to sessions' })).toHaveAttribute('data-rank', 'tertiary')
  })

  it('replays with the same settings from the result screen', async () => {
    const user = await openConfiguredLobby()
    await user.click(screen.getByRole('button', { name: 'Start secret round' }))
    await revealAndConfirm(user, 'Alex')
    await revealAndConfirm(user, 'Blair')
    await revealAndConfirm(user, 'Casey')
    await user.click(screen.getByRole('button', { name: 'Proceed to voting' }))

    for (const voter of ['Alex', 'Blair', 'Casey']) {
      await user.click(screen.getByRole('button', { name: `I’m ${voter}` }))
      await user.click(screen.getByRole('button', { name: 'Skip vote' }))
      await user.click(screen.getByRole('button', { name: 'Lock in vote' }))
    }

    expect(screen.getByRole('heading', { name: 'Nobody was voted out' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Session stats' })).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Session 1 session stats' })).toHaveTextContent('Alex')
    await user.click(screen.getByRole('button', { name: 'Group Vote' }))
    expect(gameStore.getState().game?.absoluteVotingEnabled).toBe(true)
    expect(gameStore.getState().setup?.absoluteVotingEnabled).toBe(true)
    expect(screen.getByText('Round 2')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Pass to Alex' })).toBeInTheDocument()
  })
})
