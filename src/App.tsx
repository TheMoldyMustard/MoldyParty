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

type AppView = 'home' | 'sessions' | 'lobby' | 'packs' | 'charades-sessions' | 'charades' | 'charades-packs' | 'category-bomb-sessions' | 'category-bomb' | 'category-bomb-categories' | 'roulette'
type CategoryBombDraft = CategoryBombSetupDraft

interface AppProps {
  impostorAudioController?: ImpostorAudioController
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
  </main>
}

function AppContent({ impostorAudioController }: AppProps) {
  const defaultImpostorAudio = useImpostorAudio()
  const impostorAudio = impostorAudioController ?? defaultImpostorAudio
  const [view, setView] = useState<AppView>('home')
  const [lobbyDraft, setLobbyDraft] = useState<LobbyDraft | null>(null)
  const [preferredPackId, setPreferredPackId] = useState<string | null>(null)
  const [preferredCharadesPackId, setPreferredCharadesPackId] = useState<string | null>(null)
  const [lobbyNotice, setLobbyNotice] = useState('')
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
  const impostorSessions = useGameStore((state) => state.sessionsById)
  const charadesSession = useCharadesStore((state) => state.session)
  const charadesSessions = useCharadesStore((state) => state.sessionsById)
  const charadesSessionId = useCharadesStore((state) => state.activeSessionId)
  const createCharadesSession = useCharadesStore((state) => state.createSession)
  const continueCharadesSession = useCharadesStore((state) => state.continueSession)
  const activeCharadesSession = charadesSessionId ? charadesSessions[charadesSessionId] : null
  const categoryBombRound = useCategoryBombStore((state) => state.round)
  const categoryBombSessions = useCategoryBombStore((state) => state.sessionsById)
  const categoryBombSessionId = useCategoryBombStore((state) => state.activeSessionId)
  const createCategoryBombSession = useCategoryBombStore((state) => state.createSession)
  const continueCategoryBombSession = useCategoryBombStore((state) => state.continueSession)
  const activeCategoryBombSession = categoryBombSessionId ? categoryBombSessions[categoryBombSessionId] : null
  const explicitActiveGame = useAppStore((state) => state.activeGameId)
  const activeGame = resolveActiveGame(explicitActiveGame, game !== null, charadesSession !== null, categoryBombRound !== null)
  const rouletteRosterOptions = createRouletteRosterOptions([
    { gameId: 'impostor', gameLabel: 'Impostor', sessions: impostorSessions },
    { gameId: 'charades', gameLabel: 'Forehead Charades', sessions: charadesSessions },
    { gameId: 'category-bomb', gameLabel: 'Category Bomb', sessions: categoryBombSessions },
  ])

  useEffect(() => {
    if (view !== 'home') return
    if (explicitActiveGame === 'charades' && !charadesSession) {
      const timeout = window.setTimeout(() => {
        setCharadesRecoveryNotice('The unfinished Charades game could not be recovered. Your saved session and completed statistics are still available.')
        appStore.getState().setActiveGame(null)
        setView('charades-sessions')
      }, 0)
      return () => window.clearTimeout(timeout)
    } else if (explicitActiveGame === 'category-bomb' && !categoryBombRound) {
      const timeout = window.setTimeout(() => {
        setCategoryBombRecoveryNotice('The unfinished Category Bomb round could not be recovered. Your saved session and completed statistics are still available.')
        appStore.getState().setActiveGame(null)
        setView('category-bomb-sessions')
      }, 0)
      return () => window.clearTimeout(timeout)
    }
  }, [categoryBombRound, charadesSession, explicitActiveGame, view])

  if (activeGame === 'charades' && charadesSession) return <CharadesGame onExit={() => setView('charades-sessions')} />
  if (activeGame === 'category-bomb' && categoryBombRound) return <CategoryBombGame
    onExit={() => { categoryBombStore.getState().reset(); appStore.getState().setActiveGame(null); setCategoryBombDraft(null); setView('category-bomb-sessions') }}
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
        categoryPool: session?.setup.categoryPool ?? [],
      })
      categoryBombStore.getState().editSetup()
      appStore.getState().setActiveGame(null)
      setView('category-bomb')
    }}
  />

  if (activeGame === 'impostor' && game?.phase === 'GAME_OVER') return <GameOverScreen
    audio={impostorAudio}
    onChangeCategory={() => { void impostorAudio.stop(); changeCategory(); setLobbyDraft(null); setView('lobby') }}
    onReturnToSessions={() => { void impostorAudio.stop(); returnToLobby(); setView('sessions') }}
  />

  let activeGameScreen: ReactNode = null
  if (activeGame === 'impostor' && game?.phase === 'ROLE_REVEAL') activeGameScreen = <RoleRevealScreen audio={impostorAudio} key={game.currentRevealIndex} />
  if (activeGame === 'impostor' && game?.phase === 'DISCUSSION') activeGameScreen = <DiscussionScreen audio={impostorAudio} />
  if (activeGame === 'impostor' && game?.phase === 'VOTING') activeGameScreen = <VotingScreen audio={impostorAudio} />
  if (activeGame === 'impostor' && game?.phase === 'OUTLIER_GUESS') activeGameScreen = <OutlierGuessScreen audio={impostorAudio} />
  if (activeGameScreen) return <>
    {activeGameScreen}
    <AbortGameDialog onConfirm={() => { void impostorAudio.stop(); abortGame(); setView('sessions') }} />
  </>

  if (view === 'roulette') return <RouletteScreen rosterOptions={rouletteRosterOptions} onBack={() => setView('home')} />

  if (view === 'sessions') return <SessionManagerScreen
    onBack={() => { appStore.getState().setActiveGame(null); setView('home') }}
    onCreate={(name) => { createSession(name); setLobbyDraft(null); setView('lobby') }}
    onContinue={(sessionId) => {
      continueSession(sessionId)
      if (!gameStore.getState().game) setView('lobby')
    }}
  />
  if (view === 'lobby') return <LobbyScreen audio={impostorAudio} draft={lobbyDraft} preferredPackId={preferredPackId} onPreferredPackApplied={() => setPreferredPackId(null)} notice={lobbyNotice} onDraftChange={setLobbyDraft} onBack={() => setView('sessions')} onManagePacks={() => setView('packs')} rosterLocked={activeSessionId !== null} />
  if (view === 'packs') return <main className="screen"><nav className="topbar"><button className="text-button" onClick={() => setView('lobby')}>← Back to setup</button></nav><PackManager onImported={(packId) => { setPreferredPackId(packId); setLobbyNotice('Pack imported and ready in your round.'); setView('lobby') }} /></main>
  if (view === 'charades-sessions') return <CharadesSessionManagerScreen
    notice={charadesRecoveryNotice}
    onBack={() => { appStore.getState().setActiveGame(null); setView('home') }}
    onCreate={(name) => { setCharadesRecoveryNotice(''); createCharadesSession(name); setView('charades') }}
    onContinue={(sessionId) => {
      continueCharadesSession(sessionId)
      const record = charadesStore.getState().sessionsById[sessionId]
      if (!record) {
        setCharadesRecoveryNotice('That Charades session is no longer available on this browser.')
        return
      }
      setCharadesRecoveryNotice('')
      if (record.currentGame) appStore.getState().setActiveGame('charades')
      else setView('charades')
    }}
  />
  if (view === 'charades') return <CharadesSetupScreen
    preferredPackId={preferredCharadesPackId}
    initialSettings={activeCharadesSession?.setup}
    initialPlayers={activeCharadesSession?.players}
    rosterLocked={Boolean(activeCharadesSession?.players.length)}
    legacyTrackingNotice={Boolean(activeCharadesSession && !activeCharadesSession.trackingEnabled)}
    onBack={() => {
      charadesStore.setState({ session: null, activeSessionId: null, pendingSessionName: null })
      appStore.getState().setActiveGame(null)
      setView('charades-sessions')
    }}
    onManagePacks={() => setView('charades-packs')}
  />
  if (view === 'charades-packs') return <main className="screen"><nav className="topbar"><button className="text-button" onClick={() => setView('charades')}>← Back to Charades</button></nav><PackManager onImported={(packId) => { setPreferredCharadesPackId(packId); setView('charades') }} /></main>
  if (view === 'category-bomb-sessions') return <CategoryBombSessionManagerScreen
    notice={categoryBombRecoveryNotice}
    onBack={() => { appStore.getState().setActiveGame(null); setView('home') }}
    onCreate={(name) => { setCategoryBombRecoveryNotice(''); createCategoryBombSession(name); setCategoryBombDraft(null); setView('category-bomb') }}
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
          categoryPool: session.setup.categoryPool,
        } : null)
        setView('category-bomb')
      } else {
        appStore.getState().setActiveGame('category-bomb')
      }
    }}
  />
  if (view === 'category-bomb-categories') return <CategoryBombCategoryManager
    onBack={() => setView('category-bomb')}
    onChanged={handleCategoryLibraryChanged}
  />
  if (view === 'category-bomb') return <CategoryBombSetupScreen
    initialPlayerNames={categoryBombDraft?.playerNames ?? activeCategoryBombSession?.players.map((player) => player.name)}
    initialTurnPolicy={categoryBombDraft?.turnPolicy ?? activeCategoryBombSession?.setup.turnPolicy}
    initialPassTimeBonusEnabled={categoryBombDraft?.passTimeBonusEnabled ?? activeCategoryBombSession?.setup.passTimeBonusEnabled}
    initialPassTimeBonusMinSeconds={categoryBombDraft?.passTimeBonusMinSeconds ?? (activeCategoryBombSession ? activeCategoryBombSession.setup.passTimeBonusMinMs / 1_000 : undefined)}
    initialPassTimeBonusMaxSeconds={categoryBombDraft?.passTimeBonusMaxSeconds ?? (activeCategoryBombSession ? activeCategoryBombSession.setup.passTimeBonusMaxMs / 1_000 : undefined)}
    initialTimerDisplay={categoryBombDraft?.timerDisplay ?? activeCategoryBombSession?.setup.timerDisplay}
    initialFuseMinSeconds={categoryBombDraft?.fuseMinSeconds ?? activeCategoryBombSession?.setup.fuseMinSeconds}
    initialFuseMaxSeconds={categoryBombDraft?.fuseMaxSeconds ?? activeCategoryBombSession?.setup.fuseMaxSeconds}
    initialCategoryPool={categoryBombDraft?.categoryPool ?? activeCategoryBombSession?.setup.categoryPool}
    playerRemovalLocked={Boolean(activeCategoryBombSession)}
    onManageCategories={(draft) => { setCategoryBombDraft(draft); setView('category-bomb-categories') }}
    onBack={() => {
      categoryBombStore.setState({ round: null, activeSessionId: null, pendingSessionName: null })
      appStore.getState().setActiveGame(null)
      setCategoryBombDraft(null)
      setView('category-bomb-sessions')
    }}
  />

  return <HomeScreen onOpenGame={(gameId) => {
    if (gameId === 'impostor') { appStore.getState().setActiveGame('impostor'); setView('sessions') }
    if (gameId === 'charades') { appStore.getState().setActiveGame('charades'); setView('charades-sessions') }
    if (gameId === 'category-bomb') { setCategoryBombDraft(null); appStore.getState().setActiveGame('category-bomb'); setView('category-bomb-sessions') }
    if (gameId === 'roulette') setView('roulette')
  }} />
}

function App({ impostorAudioController }: AppProps) {
  return <div className="theme-root" data-testid="theme-root" data-theme="light"><AppContent impostorAudioController={impostorAudioController} /><InstallPrompt /><UpdatePrompt /></div>
}

export default App
