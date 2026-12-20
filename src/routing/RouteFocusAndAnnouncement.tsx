import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { gameRoutes, routes } from './routes'

const routeLabels: Record<string, string> = {
  [routes.home]: 'MoldyParty',
  [routes.roulette]: 'Name Roulette',
  [gameRoutes.impostor.sessions]: 'Impostor Sessions',
  [gameRoutes.impostor.setup]: 'Impostor Setup',
  [gameRoutes.impostor.manage]: 'Impostor Packs',
  [gameRoutes.impostor.play]: 'Impostor Game',
  [gameRoutes.charades.sessions]: 'Charades Sessions',
  [gameRoutes.charades.setup]: 'Charades Setup',
  [gameRoutes.charades.manage]: 'Charades Packs',
  [gameRoutes.charades.play]: 'Charades Game',
  [gameRoutes['category-bomb'].sessions]: 'Category Bomb Sessions',
  [gameRoutes['category-bomb'].setup]: 'Category Bomb Setup',
  [gameRoutes['category-bomb'].manage]: 'Category Bomb Categories',
  [gameRoutes['category-bomb'].play]: 'Category Bomb Game',
}

export default function RouteFocusAndAnnouncement() {
  const { pathname } = useLocation()
  const label = routeLabels[pathname] ?? 'Page Not Found'

  useEffect(() => {
    document.title = label === 'MoldyParty' ? label : `${label} · MoldyParty`
    const heading = document.querySelector<HTMLElement>('main h1')
    if (heading) {
      heading.tabIndex = -1
      heading.dataset.routeFocusTarget = ''
      heading.focus()
    }
  }, [label, pathname])

  return <span className="sr-only" aria-live="polite">{label} page</span>
}
