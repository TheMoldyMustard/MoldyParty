import type { CSSProperties } from 'react'
import type { CategoryBombTimerDisplay } from '../../domain/categoryBomb'

interface CategoryBombTimerProps {
  display: CategoryBombTimerDisplay
  deadlineMs: number | null
  startedAtMs: number | null
  now: number
}

export default function CategoryBombTimer({ display, deadlineMs, startedAtMs, now }: CategoryBombTimerProps) {
  if (display === 'hidden' || deadlineMs === null || startedAtMs === null) return null
  const remainingMs = Math.max(0, deadlineMs - now)
  const remainingSeconds = Math.ceil(remainingMs / 1_000)
  const totalMs = Math.max(1, deadlineMs - startedAtMs)
  const progress = Math.max(0, Math.min(100, remainingMs / totalMs * 100))
  const showRing = display === 'circle' || display === 'both'
  const showNumber = display === 'number' || display === 'both'
  const label = `${remainingSeconds} ${remainingSeconds === 1 ? 'second' : 'seconds'} remaining`
  const ringStyle = { '--timer-progress': `${progress}%` } as CSSProperties

  return <div className={`category-bomb-timer category-bomb-timer--${display}`} role="timer" aria-label={label} data-surface="timer-token" data-display={display} data-state={remainingSeconds <= 10 ? 'urgent' : 'steady'}>
    {showRing
      ? <div className="category-bomb-timer__ring" style={ringStyle} aria-hidden="true">
          {showNumber && <span className="category-bomb-timer__number">{remainingSeconds}</span>}
        </div>
      : showNumber && <span className="category-bomb-timer__number">{remainingSeconds}</span>}
  </div>
}
