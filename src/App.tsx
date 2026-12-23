import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import AbortGameDialog from './features/game/AbortGameDialog'
import InstallPrompt from './components/InstallPrompt'
import UpdatePrompt from './components/UpdatePrompt'
import DiscussionScreen from './features/game/DiscussionScreen'
import GameOverScreen from './features/game/GameOverScreen'
import LobbyScreen, { type LobbyDraft } from './features/game/LobbyScreen'
import OutlierGuessScreen from './features/game/OutlierGuessScreen'
import RoleRevealScreen from './features/game/RoleRevealScreen'
import SessionManagerScreen from './features/game/SessionManagerScreen'
import VotingScreen from './features/game/VotingScreen'
import PackManager from './features/packs/PackManager'
import { gameStore, useGameStore } from './store/gameStore'
import CharadesGame from './features/charades/CharadesGame'
import CharadesSetupScreen from './features/charades/CharadesSetupScreen'
import CharadesSessionManagerScreen from './features/charades/CharadesSessionManagerScreen'
import { appStore, resolveActiveGame, useAppStore } from './store/appStore'
import { charadesStore, useCharadesStore } from './store/charadesStore'
import CategoryBombSetupScreen, { type CategoryBombSetupDraft } from './features/category-bomb/CategoryBombSetupScreen'
import CategoryBombGame from './features/category-bomb/CategoryBombGame'
import CategoryBombSessionManagerScreen from './features/category-bomb/CategoryBombSessionManagerScreen'
import CategoryBombCategoryManager from './features/category-bomb/CategoryBombCategoryManager'
import { categoryBombStore, useCategoryBombStore } from './store/categoryBombStore'
import type { CategoryBombCategory } from './domain/categoryBombCategories'
import RouletteScreen from './features/roulette/RouletteScreen'
import { createRouletteRosterOptions } from './features/roulette/sessionRosters'
import { useImpostorAudio, type ImpostorAudioController } from './features/game/useImpostorAudio'
import { Link, MemoryRouter, Route, Routes, useInRouterContext, useLocation, useNavigate } from 'react-router-dom'
import { gameRoutes, routes } from './routing/routes'
import PersistHydrationGate, { type HydratableStore } from './routing/PersistHydrationGate'
import RouteFocusAndAnnouncement from './routing/RouteFocusAndAnnouncement'
import { usePreferencesStore } from './store/preferencesStore'
import AppearanceSelector from './components/AppearanceSelector'
import SettingsPanel from './components/SettingsPanel'

type CategoryBombDraft = CategoryBombSetupDraft

export interface AppProps {
  impostorAudioController?: ImpostorAudioController
  hydrationStores?: HydratableStore[]
}

type HomeGameId = 'impostor' | 'charades' | 'category-bomb' | 'roulette'

const homeGames: Array<{
  id: HomeGameId
  label: string
  title: string
  description: string
}> = [
  { id: 'impostor', label: 'Launch game', title: 'Impostor', description: 'Find the impostors before they blend in.' },
  { id: 'charades', label: 'Act it out', title: 'Forehead Charades', description: 'Tilt, tap, guess, and pass through four party-ready modes.' },
  { id: 'category-bomb', label: 'Think fast', title: 'Category Bomb', description: 'Name it, tap it, and pass before the configurable timer explodes.' },
  { id: 'roulette', label: 'Quick picker', title: 'Name Roulette', description: 'Add names or borrow a saved session, then let the wheel choose.' },
]

const routingStores: HydratableStore[] = [appStore, gameStore, charadesStore, categoryBombStore].map((store) => ({
  persist: {
    hasHydrated: () => store.persist.hasHydrated(),
    onFinishHydration: (listener) => store.persist.onFinishHydration(() => listener()),
    rehydrate: () => store.persist.rehydrate(),
  },
}))

function GamePieceArt({ gameId }: { gameId: HomeGameId }) {
  if (gameId === 'impostor') return <div className="piece-scene piece-scene--pawns" aria-hidden="true"><span /><span /><span /></div>
  if (gameId === 'charades') return <div className="piece-scene piece-scene--cards" aria-hidden="true"><span /><span /><span /></div>
  if (gameId === 'category-bomb') return <div className="piece-scene piece-scene--bomb" aria-hidden="true"><span className="bomb-token" /><span className="bomb-fuse" /></div>
  return <div className="piece-scene piece-scene--wheel" aria-hidden="true"><span /><i /></div>
}

function HomeScreen({ onOpenGame }: { onOpenGame: (gameId: HomeGameId) => void }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const railRef = useRef<HTMLDivElement>(null)
  const cardRefs = useRef<Array<HTMLElement | null>>([])
  const navigationTargetRef = useRef(0)
  const programmaticScrollRef = useRef(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const settingsTriggerRef = useRef<HTMLButtonElement>(null)
  const appearance = usePreferencesStore((state) => state.appearance)
  const setAppearance = usePreferencesStore((state) => state.setAppearance)
  const closeSettings = useCallback(() => setSettingsOpen(false), [])

  const moveTo = (requestedIndex: number) => {
    const nextIndex = Math.max(0, Math.min(homeGames.length - 1, requestedIndex))
    navigationTargetRef.current = nextIndex
    programmaticScrollRef.current = true
    setActiveIndex(nextIndex)
    cardRefs.current[nextIndex]?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest', inline: 'start' })
  }

  const moveBy = (offset: number) => moveTo(navigationTargetRef.current + offset)

  const syncActiveCard = () => {
    const rail = railRef.current
    if (!rail) return
    const closestIndex = cardRefs.current.reduce((bestIndex, card, index) => {
      const bestCard = cardRefs.current[bestIndex]
      if (!card || !bestCard) return bestIndex
      return Math.abs(card.offsetLeft - rail.scrollLeft) < Math.abs(bestCard.offsetLeft - rail.scrollLeft) ? index : bestIndex
    }, 0)
    if (programmaticScrollRef.current && closestIndex !== navigationTargetRef.current) return
    programmaticScrollRef.current = false
    navigationTargetRef.current = closestIndex
    setActiveIndex(closestIndex)
  }

  const beginManualScroll = () => {
    programmaticScrollRef.current = false
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      moveBy(-1)
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      moveBy(1)
    }
  }

  return <main className="app-shell app-shell--home">
    <div className="home-utilities">
      <AppearanceSelector value={appearance} onChange={setAppearance} variant="compact" label="Quick appearance" name="quick-appearance" />
      <button ref={settingsTriggerRef} className="settings-trigger" type="button" onClick={() => setSettingsOpen(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm8 3.5-2.1-1.2.1-2.4-2.4-2.4-2.4.1L12 4 10.8 6.1 8.4 6 6 8.4l.1 2.4L4 12l2.1 1.2L6 15.6 8.4 18l2.4-.1L12 20l1.2-2.1 2.4.1 2.4-2.4-.1-2.4L20 12Z" /></svg>
        <span>Settings</span>
      </button>
    </div>
    <header className="brand-lockup">
      <div className="brand-lockup__name">
        <span className="moldy-mascot" aria-hidden="true"><i /><i /><b /></span>
        <h1>MoldyParty</h1>
        <span className="offline-badge">Offline ready</span>
      </div>
      <span className="eyebrow">Offline party games for suspicious friends</span>
      <p>Pick a game, pass the device, and make your own fun anywhere.</p>
    </header>

    <section className="game-carousel" aria-label="Party games" tabIndex={0} onKeyDown={handleKeyDown}>
      <div className="game-carousel__heading">
        <div><span className="eyebrow">Pick a game</span><h2>What are we playing?</h2></div>
        <div className="game-carousel__controls">
          <button type="button" aria-label="Previous game" disabled={activeIndex === 0} onClick={() => moveBy(-1)}>←</button>
          <button type="button" aria-label="Next game" disabled={activeIndex === homeGames.length - 1} onClick={() => moveBy(1)}>→</button>
        </div>
      </div>
      <div className="game-carousel__rail" ref={railRef} onPointerDown={beginManualScroll} onWheel={beginManualScroll} onScroll={syncActiveCard}>
        {homeGames.map((game, index) => <article
          className={`game-card game-card--${game.id}`}
          key={game.id}
          ref={(card) => { cardRefs.current[index] = card }}
          aria-labelledby={`${game.id}-title`}
          data-active={index === activeIndex ? 'true' : 'false'}
        >
          <div className="game-card__art"><GamePieceArt gameId={game.id} /></div>
          <div className="game-card__content">
            <span className="pill">{game.label}</span>
            <h2 id={`${game.id}-title`}>{game.title}</h2>
            <p>{game.description}</p>
            <button type="button" onClick={() => onOpenGame(game.id)}>Open {game.title} <span aria-hidden="true">→</span></button>
          </div>
        </article>)}
      </div>
      <div className="game-carousel__position">
        <div className="game-carousel__dots" aria-hidden="true">{homeGames.map((game, index) => <i className={index === activeIndex ? 'active' : ''} key={game.id} />)}</div>
        <span role="status" aria-live="polite">Game {activeIndex + 1} of {homeGames.length}: {homeGames[activeIndex].title}</span>
      </div>
    </section>

    <footer>Built for pass-the-device parties</footer>
    <SettingsPanel open={settingsOpen} onClose={closeSettings} returnFocusRef={settingsTriggerRef} />
  </main>
}

function NotFoundScreen() {
  return <main className="screen screen--centered">
    <section className="panel stack" aria-labelledby="not-found-title">
      <span className="eyebrow">Wrong turn</span>
      <h1 id="not-found-title">Page not found</h1>
      <p className="muted">That MoldyParty screen does not exist on this device.</p>
      <Link className="button button--hero" to={routes.home}>Return to MoldyParty</Link>
    </section>
  </main>
}

function RecoveringGameScreen() {
  return <main className="screen screen--centered"><p role="status">Checking for a saved game…</p></main>
}

function AppContent({ impostorAudioController }: AppProps) {
  const defaultImpostorAudio = useImpostorAudio()
  const impostorAudio = impostorAudioController ?? defaultImpostorAudio
  const location = useLocation()
  const navigate = useNavigate()
  const [lobbyDraft, setLobbyDraft] = useState<LobbyDraft | null>(null)
  const [preferredPackId, setPreferredPackId] = useState<string | null>(null)
  const [preferredCharadesPackId, setPreferredCharadesPackId] = useState<string | null>(null)
  const [lobbyNotice, setLobbyNotice] = useState('')
  const [impostorRecoveryNotice, setImpostorRecoveryNotice] = useState('')
  const [categoryBombDraft, setCategoryBombDraft] = useState<CategoryBombDraft | null>(null)
  const [categoryBombRecoveryNotice, setCategoryBombRecoveryNotice] = useState('')
  const [charadesRecoveryNotice, setCharadesRecoveryNotice] = useState('')
  const handleCategoryLibraryChanged = useCallback((categories: CategoryBombCategory[]) => {
    setCategoryBombDraft((current) => current ? {
      ...current,
      categoryPool: categories.filter((category) => category.enabled).map(({ id, label }) => ({ id, label })),
    } : current)
  }, [])
  const game = useGameStore((state) => state.game)
  const changeCategory = useGameStore((state) => state.changeCategory)
  const returnToLobby = useGameStore((state) => state.returnToLobby)
  const abortGame = useGameStore((state) => state.abortGame)
  const createSession = useGameStore((state) => state.createSession)
  const continueSession = useGameStore((state) => state.continueSession)
  const activeSessionId = useGameStore((state) => state.activeSessionId)
  const impostorPendingSessionName = useGameStore((state) => state.pendingSessionName)
  const impostorSetup = useGameStore((state) => state.setup)
  const impostorSessions = useGameStore((state) => state.sessionsById)
  const charadesSession = useCharadesStore((state) => state.session)
  const charadesSessions = useCharadesStore((state) => state.sessionsById)
  const charadesSessionId = useCharadesStore((state) => state.activeSessionId)
  const charadesPendingSessionName = useCharadesStore((state) => state.pendingSessionName)
  const createCharadesSession = useCharadesStore((state) => state.createSession)
  const continueCharadesSession = useCharadesStore((state) => state.continueSession)
  const activeCharadesSession = charadesSessionId ? charadesSessions[charadesSessionId] : null
  const categoryBombRound = useCategoryBombStore((state) => state.round)
  const categoryBombSessions = useCategoryBombStore((state) => state.sessionsById)
  const categoryBombSessionId = useCategoryBombStore((state) => state.activeSessionId)
  const categoryBombPendingSessionName = useCategoryBombStore((state) => state.pendingSessionName)
  const createCategoryBombSession = useCategoryBombStore((state) => state.createSession)
  const continueCategoryBombSession = useCategoryBombStore((state) => state.continueSession)
  const activeCategoryBombSession = categoryBombSessionId ? categoryBombSessions[categoryBombSessionId] : null
  const explicitActiveGame = useAppStore((state) => state.activeGameId)
  const activeGame = resolveActiveGame(explicitActiveGame, game !== null, charadesSession !== null, categoryBombRound !== null)
  const hadActiveGameRef = useRef(Boolean(activeGame))
  const rouletteRosterOptions = createRouletteRosterOptions([
    { gameId: 'impostor', gameLabel: 'Impostor', sessions: impostorSessions },
    { gameId: 'charades', gameLabel: 'Forehead Charades', sessions: charadesSessions },
    { gameId: 'category-bomb', gameLabel: 'Category Bomb', sessions: categoryBombSessions },
  ])

  useEffect(() => {
    if (location.pathname.length > 1 && location.pathname.endsWith('/')) {
      navigate(`${location.pathname.replace(/\/+$/, '')}${location.search}${location.hash}`, { replace: true })
    }
  }, [location.hash, location.pathname, location.search, navigate])

  useEffect(() => {
    if (!activeGame) return
    const playPath = gameRoutes[activeGame].play
    if (location.pathname !== playPath) navigate(playPath, { replace: true })
  }, [activeGame, location.pathname, navigate])

  useEffect(() => {
    const justLeftActiveGame = !activeGame && hadActiveGameRef.current
    hadActiveGameRef.current = Boolean(activeGame)
    if (activeGame || justLeftActiveGame) return
    const path = location.pathname
    const redirect = (target: string, notice: string, setNotice: (value: string) => void) => {
      setNotice(notice)
      navigate(target, { replace: true })
    }

    if (path === gameRoutes.impostor.play) {
      redirect(gameRoutes.impostor.sessions, 'That unfinished Impostor game is no longer available on this browser.', setImpostorRecoveryNotice)
      return
    }
    if (path === gameRoutes.charades.play) {
      redirect(gameRoutes.charades.sessions, 'That unfinished Charades game is no longer available on this browser.', setCharadesRecoveryNotice)
      return
    }
    if (path === gameRoutes['category-bomb'].play) {
      redirect(gameRoutes['category-bomb'].sessions, 'That unfinished Category Bomb game is no longer available on this browser.', setCategoryBombRecoveryNotice)
      return
    }

    const impostorContext = Boolean(activeSessionId || impostorPendingSessionName || impostorSetup)
    if ((path === gameRoutes.impostor.setup || path === gameRoutes.impostor.manage) && !impostorContext) {
      redirect(gameRoutes.impostor.sessions, 'Create or continue a session before opening setup.', setImpostorRecoveryNotice)
      return
    }
    const charadesContext = Boolean(charadesSessionId || charadesPendingSessionName)
    if ((path === gameRoutes.charades.setup || path === gameRoutes.charades.manage) && !charadesContext) {
      redirect(gameRoutes.charades.sessions, 'Create or continue a session before opening setup.', setCharadesRecoveryNotice)
      return
    }
    const categoryBombContext = Boolean(categoryBombSessionId || categoryBombPendingSessionName)
    if ((path === gameRoutes['category-bomb'].setup || path === gameRoutes['category-bomb'].manage) && !categoryBombContext) {
      redirect(gameRoutes['category-bomb'].sessions, 'Create or continue a session before opening setup.', setCategoryBombRecoveryNotice)
    }
  }, [
    activeGame,
    activeSessionId,
    categoryBombPendingSessionName,
    categoryBombSessionId,
    charadesPendingSessionName,
    charadesSessionId,
    impostorPendingSessionName,
    impostorSetup,
    location.pathname,
    navigate,
  ])

  useEffect(() => {
    if (activeGame) return
    if (explicitActiveGame === 'impostor' && !game) {
      const timeout = window.setTimeout(() => {
        setImpostorRecoveryNotice('The unfinished Impostor game could not be recovered. Your saved session and completed statistics are still available.')
        appStore.getState().setActiveGame(null)
        navigate(gameRoutes.impostor.sessions, { replace: true })
      }, 0)
      return () => window.clearTimeout(timeout)
    } else if (explicitActiveGame === 'charades' && !charadesSession) {
      const timeout = window.setTimeout(() => {
        setCharadesRecoveryNotice('The unfinished Charades game could not be recovered. Your saved session and completed statistics are still available.')
        appStore.getState().setActiveGame(null)
        navigate(gameRoutes.charades.sessions, { replace: true })
      }, 0)
      return () => window.clearTimeout(timeout)
    } else if (explicitActiveGame === 'category-bomb' && !categoryBombRound) {
      const timeout = window.setTimeout(() => {
        setCategoryBombRecoveryNotice('The unfinished Category Bomb round could not be recovered. Your saved session and completed statistics are still available.')
        appStore.getState().setActiveGame(null)
        navigate(gameRoutes['category-bomb'].sessions, { replace: true })
      }, 0)
      return () => window.clearTimeout(timeout)
    }
  }, [activeGame, categoryBombRound, charadesSession, explicitActiveGame, game, navigate])

  if (activeGame === 'charades' && charadesSession) return <CharadesGame onExit={() => navigate(gameRoutes.charades.sessions)} />
  if (activeGame === 'category-bomb' && categoryBombRound) return <CategoryBombGame
    onExit={() => { categoryBombStore.getState().reset(); appStore.getState().setActiveGame(null); setCategoryBombDraft(null); navigate(gameRoutes['category-bomb'].sessions) }}
    onSetup={() => {
      const round = categoryBombStore.getState().round
      const session = categoryBombStore.getState().activeSessionId
        ? categoryBombStore.getState().sessionsById[categoryBombStore.getState().activeSessionId!]
        : null
      if (round) setCategoryBombDraft({
        playerNames: round.settings.players.map((player) => player.name),
        turnPolicy: round.settings.turnPolicy,
        passTimeBonusEnabled: round.settings.passTimeBonusEnabled,
        passTimeBonusMinSeconds: round.settings.passTimeBonusMinMs / 1_000,
        passTimeBonusMaxSeconds: round.settings.passTimeBonusMaxMs / 1_000,
        timerDisplay: round.settings.timerDisplay,
        fuseMinSeconds: round.settings.fuseMinSeconds,
        fuseMaxSeconds: round.settings.fuseMaxSeconds,
        categoryChangeMode: round.settings.categoryChangeMode,
        categoryChangeChancePercent: round.settings.categoryChangeChancePercent,
        categoryPool: session?.setup.categoryPool ?? [],
      })
      categoryBombStore.getState().editSetup()
      appStore.getState().setActiveGame(null)
      navigate(gameRoutes['category-bomb'].setup)
    }}
  />

  if (activeGame === 'impostor' && game?.phase === 'GAME_OVER') return <GameOverScreen
    audio={impostorAudio}
    onChangeCategory={() => { void impostorAudio.stop(); changeCategory(); setLobbyDraft(null); navigate(gameRoutes.impostor.setup) }}
    onReturnToSessions={() => { void impostorAudio.stop(); returnToLobby(); navigate(gameRoutes.impostor.sessions) }}
  />

  let activeGameScreen: ReactNode = null
  if (activeGame === 'impostor' && game?.phase === 'ROLE_REVEAL') activeGameScreen = <RoleRevealScreen audio={impostorAudio} key={game.currentRevealIndex} />
  if (activeGame === 'impostor' && game?.phase === 'DISCUSSION') activeGameScreen = <DiscussionScreen audio={impostorAudio} />
  if (activeGame === 'impostor' && game?.phase === 'VOTING') activeGameScreen = <VotingScreen audio={impostorAudio} />
  if (activeGame === 'impostor' && game?.phase === 'OUTLIER_GUESS') activeGameScreen = <OutlierGuessScreen audio={impostorAudio} />
  if (activeGameScreen) return <>
    {activeGameScreen}
    <AbortGameDialog onConfirm={() => { void impostorAudio.stop(); abortGame(); navigate(gameRoutes.impostor.sessions) }} />
  </>

  const rouletteScreen = <RouletteScreen rosterOptions={rouletteRosterOptions} onBack={() => navigate(routes.home)} />
  const impostorSessionsScreen = <SessionManagerScreen
    notice={impostorRecoveryNotice}
    onBack={() => { appStore.getState().setActiveGame(null); navigate(routes.home) }}
    onCreate={(name) => { createSession(name); setLobbyDraft(null); navigate(gameRoutes.impostor.setup) }}
    onContinue={(sessionId) => {
      continueSession(sessionId)
      if (!gameStore.getState().game) navigate(gameRoutes.impostor.setup)
    }}
  />
  const impostorSetupScreen = <LobbyScreen audio={impostorAudio} draft={lobbyDraft} preferredPackId={preferredPackId} onPreferredPackApplied={() => setPreferredPackId(null)} notice={lobbyNotice} onDraftChange={setLobbyDraft} onBack={() => navigate(gameRoutes.impostor.sessions)} onManagePacks={() => navigate(gameRoutes.impostor.manage)} rosterLocked={activeSessionId !== null} />
  const impostorPacksScreen = <main className="screen"><nav className="topbar"><button className="text-button" onClick={() => navigate(gameRoutes.impostor.setup)}>← Back to setup</button></nav><PackManager onImported={(packId) => { setPreferredPackId(packId); setLobbyNotice('Pack imported and ready in your round.'); navigate(gameRoutes.impostor.setup) }} /></main>
  const charadesSessionsScreen = <CharadesSessionManagerScreen
    notice={charadesRecoveryNotice}
    onBack={() => { appStore.getState().setActiveGame(null); navigate(routes.home) }}
    onCreate={(name) => { setCharadesRecoveryNotice(''); createCharadesSession(name); navigate(gameRoutes.charades.setup) }}
    onContinue={(sessionId) => {
      continueCharadesSession(sessionId)
      const record = charadesStore.getState().sessionsById[sessionId]
      if (!record) {
        setCharadesRecoveryNotice('That Charades session is no longer available on this browser.')
        return
      }
      setCharadesRecoveryNotice('')
      if (record.currentGame) appStore.getState().setActiveGame('charades')
      else navigate(gameRoutes.charades.setup)
    }}
  />
  const charadesSetupScreen = <CharadesSetupScreen
    preferredPackId={preferredCharadesPackId}
    initialSettings={activeCharadesSession?.setup}
    initialPlayers={activeCharadesSession?.players}
    rosterLocked={Boolean(activeCharadesSession?.players.length)}
    legacyTrackingNotice={Boolean(activeCharadesSession && !activeCharadesSession.trackingEnabled)}
    onBack={() => {
      charadesStore.setState({ session: null, activeSessionId: null, pendingSessionName: null })
      appStore.getState().setActiveGame(null)
      navigate(gameRoutes.charades.sessions)
    }}
    onManagePacks={() => navigate(gameRoutes.charades.manage)}
  />
  const charadesPacksScreen = <main className="screen"><nav className="topbar"><button className="text-button" onClick={() => navigate(gameRoutes.charades.setup)}>← Back to Charades</button></nav><PackManager onImported={(packId) => { setPreferredCharadesPackId(packId); navigate(gameRoutes.charades.setup) }} /></main>
  const categoryBombSessionsScreen = <CategoryBombSessionManagerScreen
    notice={categoryBombRecoveryNotice}
    onBack={() => { appStore.getState().setActiveGame(null); navigate(routes.home) }}
    onCreate={(name) => { setCategoryBombRecoveryNotice(''); createCategoryBombSession(name); setCategoryBombDraft(null); navigate(gameRoutes['category-bomb'].setup) }}
    onContinue={(sessionId) => {
      continueCategoryBombSession(sessionId)
      const session = categoryBombStore.getState().sessionsById[sessionId]
      if (!session) {
        setCategoryBombRecoveryNotice('That Category Bomb session is no longer available on this browser.')
        return
      }
      setCategoryBombRecoveryNotice('')
      if (!session?.currentRound) {
        setCategoryBombDraft(session ? {
          playerNames: session.players.map((player) => player.name),
          turnPolicy: session.setup.turnPolicy,
          passTimeBonusEnabled: session.setup.passTimeBonusEnabled,
          passTimeBonusMinSeconds: session.setup.passTimeBonusMinMs / 1_000,
          passTimeBonusMaxSeconds: session.setup.passTimeBonusMaxMs / 1_000,
          timerDisplay: session.setup.timerDisplay,
          fuseMinSeconds: session.setup.fuseMinSeconds,
          fuseMaxSeconds: session.setup.fuseMaxSeconds,
          categoryChangeMode: session.setup.categoryChangeMode,
          categoryChangeChancePercent: session.setup.categoryChangeChancePercent,
          categoryPool: session.setup.categoryPool,
        } : null)
        navigate(gameRoutes['category-bomb'].setup)
      } else {
        appStore.getState().setActiveGame('category-bomb')
      }
    }}
  />
  const categoryBombCategoriesScreen = <CategoryBombCategoryManager
    onBack={() => navigate(gameRoutes['category-bomb'].setup)}
    onChanged={handleCategoryLibraryChanged}
  />
  const categoryBombSetupScreen = <CategoryBombSetupScreen
    initialPlayerNames={categoryBombDraft?.playerNames ?? activeCategoryBombSession?.players.map((player) => player.name)}
    initialTurnPolicy={categoryBombDraft?.turnPolicy ?? activeCategoryBombSession?.setup.turnPolicy}
    initialPassTimeBonusEnabled={categoryBombDraft?.passTimeBonusEnabled ?? activeCategoryBombSession?.setup.passTimeBonusEnabled}
    initialPassTimeBonusMinSeconds={categoryBombDraft?.passTimeBonusMinSeconds ?? (activeCategoryBombSession ? activeCategoryBombSession.setup.passTimeBonusMinMs / 1_000 : undefined)}
    initialPassTimeBonusMaxSeconds={categoryBombDraft?.passTimeBonusMaxSeconds ?? (activeCategoryBombSession ? activeCategoryBombSession.setup.passTimeBonusMaxMs / 1_000 : undefined)}
    initialTimerDisplay={categoryBombDraft?.timerDisplay ?? activeCategoryBombSession?.setup.timerDisplay}
    initialFuseMinSeconds={categoryBombDraft?.fuseMinSeconds ?? activeCategoryBombSession?.setup.fuseMinSeconds}
    initialFuseMaxSeconds={categoryBombDraft?.fuseMaxSeconds ?? activeCategoryBombSession?.setup.fuseMaxSeconds}
    initialCategoryChangeMode={categoryBombDraft?.categoryChangeMode ?? activeCategoryBombSession?.setup.categoryChangeMode}
    initialCategoryChangeChancePercent={categoryBombDraft?.categoryChangeChancePercent ?? activeCategoryBombSession?.setup.categoryChangeChancePercent}
    initialCategoryPool={categoryBombDraft?.categoryPool ?? activeCategoryBombSession?.setup.categoryPool}
    playerRemovalLocked={Boolean(activeCategoryBombSession)}
    onManageCategories={(draft) => { setCategoryBombDraft(draft); navigate(gameRoutes['category-bomb'].manage) }}
    onBack={() => {
      categoryBombStore.setState({ round: null, activeSessionId: null, pendingSessionName: null })
      appStore.getState().setActiveGame(null)
      setCategoryBombDraft(null)
      navigate(gameRoutes['category-bomb'].sessions)
    }}
  />

  const homeScreen = <HomeScreen onOpenGame={(gameId) => {
    if (gameId === 'impostor') navigate(gameRoutes.impostor.sessions)
    if (gameId === 'charades') navigate(gameRoutes.charades.sessions)
    if (gameId === 'category-bomb') { setCategoryBombDraft(null); navigate(gameRoutes['category-bomb'].sessions) }
    if (gameId === 'roulette') navigate(routes.roulette)
  }} />

  return <Routes>
    <Route path={routes.home} element={homeScreen} />
    <Route path={routes.roulette} element={rouletteScreen} />
    <Route path={gameRoutes.impostor.sessions} element={impostorSessionsScreen} />
    <Route path={gameRoutes.impostor.setup} element={impostorSetupScreen} />
    <Route path={gameRoutes.impostor.manage} element={impostorPacksScreen} />
    <Route path={gameRoutes.impostor.play} element={<RecoveringGameScreen />} />
    <Route path={gameRoutes.charades.sessions} element={charadesSessionsScreen} />
    <Route path={gameRoutes.charades.setup} element={charadesSetupScreen} />
    <Route path={gameRoutes.charades.manage} element={charadesPacksScreen} />
    <Route path={gameRoutes.charades.play} element={<RecoveringGameScreen />} />
    <Route path={gameRoutes['category-bomb'].sessions} element={categoryBombSessionsScreen} />
    <Route path={gameRoutes['category-bomb'].setup} element={categoryBombSetupScreen} />
    <Route path={gameRoutes['category-bomb'].manage} element={categoryBombCategoriesScreen} />
    <Route path={gameRoutes['category-bomb'].play} element={<RecoveringGameScreen />} />
    <Route path={routes.notFound} element={<NotFoundScreen />} />
  </Routes>
}

function AppShell({ impostorAudioController, hydrationStores = routingStores }: AppProps) {
  const appearance = usePreferencesStore((state) => state.appearance)
  return <div className="theme-root" data-testid="theme-root" data-theme={appearance}>
    <PersistHydrationGate stores={hydrationStores}>
      <RouteFocusAndAnnouncement />
      <AppContent impostorAudioController={impostorAudioController} />
    </PersistHydrationGate>
    <InstallPrompt />
    <UpdatePrompt />
  </div>
}

function App(props: AppProps) {
  const hasRouter = useInRouterContext()
  if (hasRouter) return <AppShell {...props} />
  return <MemoryRouter initialEntries={[routes.home]}><AppShell {...props} hydrationStores={props.hydrationStores ?? []} /></MemoryRouter>
}

export default App
