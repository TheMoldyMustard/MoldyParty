import type { CategoryBombRound } from '../../domain/categoryBomb'

interface CategoryBombCountdownScreenProps {
  round: CategoryBombRound
  countdown: number | null
}

export default function CategoryBombCountdownScreen({ round, countdown }: CategoryBombCountdownScreenProps) {
  return <main className="category-bomb-countdown" data-surface="countdown-card">
    <span className="eyebrow">Your category</span>
    <h1 data-wrap="anywhere">{round.categoryLabel}</h1>
    {countdown === null
      ? <p role="status">Get ready…</p>
      : <div className="category-bomb-countdown__number" role="timer" aria-label={`Game starts in ${countdown} ${countdown === 1 ? 'second' : 'seconds'}`}>{countdown}</div>}
  </main>
}
