import 'fake-indexeddb/auto'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import BrowserApp from '../BrowserApp'
import { appStore } from '../store/appStore'
import { categoryBombStore } from '../store/categoryBombStore'
import { charadesStore } from '../store/charadesStore'
import { gameStore } from '../store/gameStore'

function LocationProbe() {
  const location = useLocation()
  return <div data-testid="location">{location.pathname}</div>
}

describe('URL navigation', () => {
  beforeEach(() => {
    localStorage.clear()
    window.history.replaceState(null, '', '/')
    appStore.setState({ activeGameId: null, recoveryNotice: '' })
    gameStore.setState({ game: null, setup: null, sessionsById: {}, activeSessionId: null, pendingSessionName: null })
    charadesStore.setState({ session: null, sessionsById: {}, activeSessionId: null, pendingSessionName: null })
    categoryBombStore.setState({ round: null, sessionsById: {}, activeSessionId: null, pendingSessionName: null })
  })

  it('renders Name Roulette from its direct URL', () => {
    render(<MemoryRouter initialEntries={['/roulette']}><App hydrationStores={[]} /></MemoryRouter>)

    expect(screen.getByRole('heading', { name: 'Name Roulette' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'MoldyParty', level: 1 })).not.toBeInTheDocument()
  })

  it('provides browser history context at the production entry boundary', () => {
    window.history.replaceState(null, '', '/roulette')

    render(<BrowserApp hydrationStores={[]} />)

    expect(screen.getByRole('heading', { name: 'Name Roulette' })).toBeInTheDocument()
  })

  it('shows a recoverable not-found screen for an unknown URL', () => {
    render(<MemoryRouter initialEntries={['/definitely-missing']}><App hydrationStores={[]} /></MemoryRouter>)

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Return to MoldyParty' })).toHaveAttribute('href', '/')
  })

  it('normalizes a trailing slash to the canonical route', async () => {
    render(<MemoryRouter initialEntries={['/roulette/']}><App hydrationStores={[]} /><LocationProbe /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Name Roulette' })).toBeInTheDocument()
    expect(screen.getByTestId('location').textContent).toBe('/roulette')
  })

  it.each([
    ['Impostor', '/impostor/sessions'],
    ['Forehead Charades', '/charades/sessions'],
    ['Category Bomb', '/category-bomb/sessions'],
    ['Name Roulette', '/roulette'],
  ])('opens %s at its stable URL without creating a false active-game pointer', async (gameName, expectedPath) => {
    const user = userEvent.setup()
    render(<MemoryRouter initialEntries={['/']}><App hydrationStores={[]} /><LocationProbe /></MemoryRouter>)

    await user.click(screen.getByRole('button', { name: `Open ${gameName}` }))

    expect(screen.getByTestId('location')).toHaveTextContent(expectedPath)
    expect(appStore.getState().activeGameId).toBeNull()
  })

  it('does not render a route before the routing stores have hydrated', () => {
    const hydration = vi.spyOn(appStore.persist, 'hasHydrated').mockReturnValue(false)

    render(<MemoryRouter initialEntries={['/roulette']}><App /></MemoryRouter>)

    expect(screen.getByRole('status')).toHaveTextContent('Loading MoldyParty')
    expect(screen.queryByRole('heading', { name: 'Name Roulette' })).not.toBeInTheDocument()
    hydration.mockRestore()
  })

  it('canonicalizes a recovered active game to its play URL', () => {
    gameStore.getState().createSession('Friday Crew')
    gameStore.getState().startGame({
      playerNames: ['Alex', 'Blair', 'Casey'],
      impostorCount: 1,
      pack: { id: 'test', packName: 'Test', category: 'Test', source: 'builtIn', items: [{ word: 'Moon', hint: 'Orbit' }] },
      hintsEnabled: true,
      jesterEnabled: false,
      outlierEnabled: false,
      outlierHintsEnabled: false,
      absoluteVotingEnabled: false,
      discussionDurationSeconds: null,
    })
    appStore.getState().setActiveGame('impostor')

    render(<MemoryRouter initialEntries={['/roulette']}><App hydrationStores={[]} /><LocationProbe /></MemoryRouter>)

    expect(screen.getByRole('heading', { name: 'Pass to Alex' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/impostor/play')
  })

  it('canonicalizes a recovered Charades game without changing its phase', () => {
    charadesStore.getState().startSession({
      mode: 'classic',
      packId: 'test-pack',
      packName: 'Test Pack',
      durationSeconds: 60,
      categories: [],
      vibes: [],
      motionEnabled: false,
      henyoTapAnswersEnabled: false,
      noRepeatEnabled: false,
      players: [{ id: 'alex', name: 'Alex' }, { id: 'blair', name: 'Blair' }],
    }, [{ word: 'Moon', category: 'object' }, { word: 'Star', category: 'object' }])
    const phase = charadesStore.getState().session?.phase

    render(<MemoryRouter initialEntries={['/']}><App hydrationStores={[]} /><LocationProbe /></MemoryRouter>)

    expect(screen.getByTestId('location')).toHaveTextContent('/charades/play')
    expect(charadesStore.getState().session?.phase).toBe(phase)
  })

  it('canonicalizes a recovered Category Bomb game without changing its phase', () => {
    categoryBombStore.getState().startSetup(['Alex', 'Blair', 'Casey'], 'fair-cycle')
    const phase = categoryBombStore.getState().round?.phase

    render(<MemoryRouter initialEntries={['/roulette']}><App hydrationStores={[]} /><LocationProbe /></MemoryRouter>)

    expect(screen.getByTestId('location')).toHaveTextContent('/category-bomb/play')
    expect(categoryBombStore.getState().round?.phase).toBe(phase)
  })

  it('redirects an unavailable play URL to its session manager with a notice', async () => {
    render(<MemoryRouter initialEntries={['/impostor/play']}><App hydrationStores={[]} /><LocationProbe /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Impostor sessions' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('unfinished Impostor game is no longer available')
    expect(screen.getByTestId('location')).toHaveTextContent('/impostor/sessions')
  })

  it('redirects setup without local session context', async () => {
    render(<MemoryRouter initialEntries={['/charades/setup']}><App hydrationStores={[]} /><LocationProbe /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Forehead Charades sessions' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Create or continue a session before opening setup')
    expect(screen.getByTestId('location')).toHaveTextContent('/charades/sessions')
  })

  it.each([
    ['/impostor/setup', 'Who can you trust?', () => gameStore.getState().createSession('Friday Crew')],
    ['/charades/setup', 'Forehead Charades', () => charadesStore.getState().createSession('Guess Crew')],
    ['/category-bomb/setup', 'Category Bomb', () => categoryBombStore.getState().createSession('Bomb Crew')],
  ])('reloads the contextual setup route %s when its local draft exists', (path, heading, prepare) => {
    prepare()

    render(<MemoryRouter initialEntries={[path]}><App hydrationStores={[]} /></MemoryRouter>)

    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument()
  })

  it.each([
    ['/impostor/packs', 'Custom packs', () => gameStore.getState().createSession('Friday Crew')],
    ['/charades/packs', 'Custom packs', () => charadesStore.getState().createSession('Guess Crew')],
    ['/category-bomb/categories', 'Category library', () => categoryBombStore.getState().createSession('Bomb Crew')],
  ])('renders the contextual manager route %s when its local draft exists', (path, heading, prepare) => {
    prepare()

    render(<MemoryRouter initialEntries={[path]}><App hydrationStores={[]} /></MemoryRouter>)

    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument()
  })

  it('clears a stale active-game pointer and explains the recovery failure', async () => {
    appStore.getState().setActiveGame('charades')

    render(<MemoryRouter initialEntries={['/roulette']}><App hydrationStores={[]} /><LocationProbe /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Forehead Charades sessions' })).toBeInTheDocument()
    expect(screen.getByText(/unfinished Charades game could not be recovered/i)).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/charades/sessions')
    expect(appStore.getState().activeGameId).toBeNull()
  })
})
