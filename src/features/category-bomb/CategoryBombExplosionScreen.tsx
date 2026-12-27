import type { CategoryBombRound } from '../../domain/categoryBomb'
interface CategoryBombExplosionScreenProps {
  round: CategoryBombRound
  onExit: () => void
  onReplay: () => void
  onReviewRules: () => void
}

export default function CategoryBombExplosionScreen({ round, onExit, onReplay, onReviewRules }: CategoryBombExplosionScreenProps) {
  const player = round.settings.players.find((candidate) => candidate.id === round.explodedPlayerId)
  const acceptedAnswers = round.acceptedAnswerPlayerIds.length
  return <main className="category-bomb-explosion" data-surface="result-sheet" data-outcome={round.explosionReason === 'foul' ? 'foul' : 'timer'}>
    <span className="category-bomb-explosion__icon" data-testid="category-bomb-explosion-token" aria-hidden="true"><i /><i /><i /><i /></span>
    <span className="eyebrow">{round.explosionReason === 'foul' ? 'Invalid or repeated answer' : 'The bomb went off'}</span>
    <h1>{player?.name ?? 'Someone'} got exploded!</h1>
    <p>{round.settings.categoryChangeMode === 'off' ? 'Category' : 'Final category'}: <strong>{round.categoryLabel}</strong></p>
    <div className="stats-summary" data-surface="score-summary" aria-label="Completed bomb stats">
      <span><strong>{acceptedAnswers}</strong> accepted {acceptedAnswers === 1 ? 'answer' : 'answers'}</span>
      <span><strong>{round.explosionReason === 'foul' ? 'Foul' : 'Timer'}</strong> explosion</span>
    </div>
    <div className="action-row" data-surface="action-rack">
      <button className="button button--hero" data-rank="primary" type="button" onClick={onReplay}>New bomb</button>
      <button className="button button--secondary" data-rank="secondary" type="button" onClick={onReviewRules}>Review rules</button>
      <button className="text-button" data-rank="tertiary" type="button" onClick={onExit}>Return to sessions</button>
    </div>
  </main>
}
