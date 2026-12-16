import { gameStore, useGameStore } from '../../store/gameStore'
import PassDeviceMask from './PassDeviceMask'
import type { ImpostorAudioController } from './useImpostorAudio'

interface VotingScreenProps {
  audio: ImpostorAudioController
}

export default function VotingScreen({ audio }: VotingScreenProps) {
  const game = useGameStore((state) => state.game)!
  const isVoteReady = useGameStore((state) => state.isVoteReady)
  const pendingVote = useGameStore((state) => state.pendingVote)
  const showVote = useGameStore((state) => state.showVote)
  const enableAbsoluteVoting = useGameStore((state) => state.enableAbsoluteVoting)
  const castVote = useGameStore((state) => state.castVote)
  const confirmVote = useGameStore((state) => state.confirmVote)
  const voter = game.players[game.currentVoterIndex]
  const selectedIds = Array.isArray(pendingVote) ? pendingVote : []
  const isGroupVote = game.absoluteVotingEnabled

  function lockVote() {
    const before = gameStore.getState().game
    confirmVote()
    const after = gameStore.getState().game
    if (!before || !after || before === after) return
    if (after.phase === 'GAME_OVER') audio.roundResult()
    else audio.voteLocked()
  }

  if (!isVoteReady && !isGroupVote) {
    return <PassDeviceMask
      playerName={voter.name}
      eyebrow={`Secret vote · ${game.currentVoterIndex + 1} of ${game.players.length}`}
      actionLabel={`I’m ${voter.name}`}
      onReady={showVote}
      secondaryActionLabel="Proceed to Group Vote"
      onSecondaryAction={enableAbsoluteVoting}
    />
  }

  return (
    <main className="screen voting-screen" data-surface="voting-board">
      <span className="eyebrow">{isGroupVote ? 'Group Vote' : `${voter.name}’s secret ballot`}</span>
      <h1>Who should be voted out?</h1>
      <p>{isGroupVote
        ? `Everyone chooses together. Select up to ${game.impostorCount} player${game.impostorCount === 1 ? '' : 's'}, then lock in the result.`
        : `Choose up to ${game.impostorCount} player${game.impostorCount === 1 ? '' : 's'}. Your choice stays hidden after you lock it in.`}</p>
      <div className="ballot-grid" role="group" data-surface="ballot-board" aria-label={`Vote for up to ${game.impostorCount} player${game.impostorCount === 1 ? '' : 's'}`}>
        {game.players.filter((player) => isGroupVote || player.id !== voter.id).map((player) => {
          const selected = selectedIds.includes(player.id)
          return <button aria-pressed={selected} data-surface="ballot-tile" data-state={selected ? 'selected' : 'unselected'} className={selected ? 'selected' : ''} type="button" key={player.id} onClick={() => castVote(player.id)}>{player.name}</button>
        })}
        {!isGroupVote && <button aria-pressed={pendingVote === null} data-surface="ballot-tile" data-kind="skip" data-state={pendingVote === null ? 'selected' : 'unselected'} className={`skip ${pendingVote === null ? 'selected' : ''}`} type="button" onClick={() => castVote(null)}>Skip vote</button>}
      </div>
      <button className="button button--hero" data-action="primary" type="button" disabled={pendingVote === undefined || (Array.isArray(pendingVote) && pendingVote.length === 0)} onClick={lockVote}>{isGroupVote ? 'Decide the vote' : 'Lock in vote'}</button>
    </main>
  )
}
