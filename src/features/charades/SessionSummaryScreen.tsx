import { getTeamScores, type CharadesSession } from '../../domain/charades'

interface SessionSummaryScreenProps {
  session: CharadesSession
  onExit: () => void
}

export default function SessionSummaryScreen({ session, onExit }: SessionSummaryScreenProps) {
  const teams = session.settings.teams
  const scores = getTeamScores(session)
  if (!teams) return null
  const best = Math.max(...scores)
  const tied = scores[0] === scores[1]
  const trackingState = session.turnSummaries.every((summary) => summary.holderPlayerId !== null) ? 'tracked' : 'legacy'
  return <main className="screen charades-summary-screen charades-session-summary" data-surface="final-scoreboard">
    <span className="result-decoration" aria-hidden="true"><i /><i /><i /><i /><i /></span>
    <span className="eyebrow">Team Relay complete</span>
    <h1>{tied ? 'It’s a tie!' : `${teams[scores[0] === best ? 0 : 1].name} wins!`}</h1>
    <p className="tracking-status" role="status" data-state={trackingState}>{trackingState === 'tracked' ? 'All turns were tracked to players.' : 'Legacy turns are included in team totals but are not attributed to individual players.'}</p>
    <div className="relay-scoreboard" data-surface="ranking-board">{teams.map((team, index) => {
      const rank = scores[index] === best ? 'leader' : 'runner-up'
      return <article className={rank === 'leader' ? 'relay-score relay-score--leader' : 'relay-score'} data-rank={rank} key={team.id}><strong>{team.name}</strong><span>{scores[index]} points</span><small>{session.teamTurnCounts[index]} turns</small></article>
    })}</div>
    <button className="button button--hero" data-rank="primary" type="button" onClick={onExit}>Return to sessions</button>
  </main>
}
