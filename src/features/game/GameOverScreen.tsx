import { useGameStore } from '../../store/gameStore'
import { calculateSpecialRoleOutcomes } from '../../domain/game'
import type { PlayerRole } from '../../domain/types'
import SessionStatsTable from './SessionStatsTable'
import type { ImpostorAudioController } from './useImpostorAudio'

interface GameOverScreenProps {
  audio: ImpostorAudioController
  onChangeCategory: () => void
  onReturnToSessions: () => void
}

export default function GameOverScreen({ audio, onChangeCategory, onReturnToSessions }: GameOverScreenProps) {
  const game = useGameStore((state) => state.game)!
  const playAgain = useGameStore((state) => state.playAgain)
  const activeSessionId = useGameStore((state) => state.activeSessionId)
  const session = useGameStore((state) => activeSessionId ? state.sessionsById[activeSessionId] : null)
  const result = game.voteResult!
  const eliminatedPlayerIds = result.eliminatedPlayerIds
    ?? (result.eliminatedPlayerId ? [result.eliminatedPlayerId] : [])
  const eliminated = game.players.filter((player) => eliminatedPlayerIds.includes(player.id))
  const specialOutcomes = calculateSpecialRoleOutcomes(game)
  const heading = eliminated.length === 0
    ? 'Nobody was voted out'
    : eliminated.length === 1
      ? `${eliminated[0].name} was voted out`
      : `${eliminated.map((player) => player.name).join(' and ')} were voted out`
  const roleLabels: Record<PlayerRole, string> = {
    INNOCENT: 'Innocent',
    IMPOSTOR: 'Impostor',
    JESTER: 'Jester',
    OUTLIER: 'Outlier',
  }
  const eliminatedVerdict = eliminated.some((player) => player.role === 'IMPOSTOR')
    ? 'You caught an impostor.'
    : eliminated.some((player) => player.role === 'JESTER')
      ? 'The Jester got their wish.'
      : 'They were not an impostor.'

  function replay(options?: { absoluteVotingEnabled?: boolean }) {
    playAgain(options)
    void audio.startRound()
  }

  return (
    <main className="screen result-screen" data-surface="result-board">
      <span className="result-decoration" data-testid="result-decoration" aria-hidden="true"><i /><i /><i /><i /><i /></span>
      <span className="eyebrow">Round complete</span>
      <h1 data-level="result-title">{heading}</h1>
      {eliminated.length > 0 && <p className={`verdict verdict--${eliminated[0].role.toLowerCase()}`} role="status" data-surface="verdict">{eliminatedVerdict}</p>}
      <div className="reveal-summary" data-surface="score-summary">
        <div><small>Secret word</small><strong>{game.currentWord}</strong></div>
      </div>
      {specialOutcomes.length > 0 && <section className="special-outcomes" aria-label="Special role outcomes">
        {specialOutcomes.map((outcome) => {
          const player = game.players.find((candidate) => candidate.id === outcome.playerId)!
          const guess = outcome.role === 'OUTLIER'
            ? game.outlierGuesses.find((candidate) => candidate.playerId === player.id)
            : undefined
          return <article className={`special-outcome special-outcome--${outcome.won ? 'win' : 'loss'}`} data-surface="outcome-card" data-state={outcome.won ? 'win' : 'loss'} key={player.id}>
            <strong>{player.name} {outcome.won ? 'won' : 'lost'} as {roleLabels[outcome.role]}</strong>
            <span>{outcome.reason}</span>
            {guess && <small>Guess: {guess.guess}</small>}
          </article>
        })}
      </section>}
      <section className="role-reveal" aria-labelledby="player-roles-title">
        <h2 id="player-roles-title">Everyone’s role</h2>
        <ul className="role-roster" data-surface="role-roster" aria-label="Player roles">
          {game.players.map((player) => <li className={`role-roster__item role-roster__item--${player.role.toLowerCase()}`} key={player.id}>
            <strong>{player.name}</strong>
            <span>{roleLabels[player.role]}</span>
            {eliminatedPlayerIds.includes(player.id) && <small>Voted out</small>}
          </li>)}
        </ul>
      </section>
      {session && <section className="session-result-stats" aria-labelledby="session-stats-title">
        <h2 id="session-stats-title">Session stats</h2>
        <SessionStatsTable session={session} />
      </section>}
      <div className="result-actions" data-surface="action-rack">
        <button className="button button--hero" data-rank="primary" type="button" onClick={() => replay()}>Play again</button>
        <button className="button button--secondary" data-rank="secondary" type="button" onClick={() => replay({ absoluteVotingEnabled: true })}>Group Vote</button>
        <button className="button button--secondary" data-rank="secondary" type="button" onClick={onChangeCategory}>Change category</button>
        <button className="text-button" data-rank="tertiary" type="button" onClick={onReturnToSessions}>Return to sessions</button>
      </div>
    </main>
  )
}
