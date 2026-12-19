import type { AppGameId } from '../domain/types'

export const routes = {
  home: '/',
  roulette: '/roulette',
  notFound: '*',
} as const

export const gameRoutes = {
  impostor: {
    sessions: '/impostor/sessions',
    setup: '/impostor/setup',
    manage: '/impostor/packs',
    play: '/impostor/play',
  },
  charades: {
    sessions: '/charades/sessions',
    setup: '/charades/setup',
    manage: '/charades/packs',
    play: '/charades/play',
  },
  'category-bomb': {
    sessions: '/category-bomb/sessions',
    setup: '/category-bomb/setup',
    manage: '/category-bomb/categories',
    play: '/category-bomb/play',
  },
} as const satisfies Record<AppGameId, {
  sessions: string
  setup: string
  manage: string
  play: string
}>
