import { describe, expect, it } from 'vitest'
import { gameRoutes, routes } from './routes'

describe('route contract', () => {
  it('provides stable public paths for every screen family', () => {
    expect(routes).toEqual({
      home: '/',
      roulette: '/roulette',
      notFound: '*',
    })
    expect(gameRoutes).toEqual({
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
    })
  })
})
