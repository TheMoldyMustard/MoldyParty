import { beforeEach, describe, expect, it } from 'vitest'
import { createCategoryBombStore } from './categoryBombStore'

function names(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `Player ${index + 1}`)
}

describe('Category Bomb store', () => {
  beforeEach(() => localStorage.clear())

  it('creates a named session and commits an exploded bomb exactly once', () => {
    const store = createCategoryBombStore('category-bomb-sessions', () => 0, localStorage, () => 1_000, undefined, () => 'session-1')
    store.getState().createSession('Friday Crew')
    store.getState().startSetup(['Alex', 'Blair', 'Casey'], 'fair-cycle')
    store.getState().arm(1_000)
    const firstHolder = store.getState().round!.currentPlayerId!
    store.getState().acceptAnswer(store.getState().round!.actionToken, 1_100)
    const exploded = store.getState().round!.currentPlayerId!
    store.getState().callFoul(store.getState().round!.actionToken, 1_200)
    store.getState().syncClock(2_000)

    const session = store.getState().sessionsById['session-1']
    expect(session.completedBombs).toBe(1)
    expect(session.statsByPlayerId[firstHolder].successfulAnswers).toBe(1)
    expect(session.statsByPlayerId[exploded].foulExplosions).toBe(1)
  })

  it('routes setup, seat swaps, arm, answer, foul, replay, and reset through the domain', () => {
    const store = createCategoryBombStore('category-bomb-commands', () => 0, localStorage, () => 1_000)
    store.getState().startSetup(names(4), 'fair-cycle')
    const before = store.getState().round!
    const [first, second] = before.settings.players
    store.getState().swapSeats(first.id, second.id)
    expect(store.getState().round?.settings.players[0].seat).toBe(second.seat)

    store.getState().arm(1_000)
    const armed = store.getState().round!
    store.getState().acceptAnswer(armed.actionToken, 1_100)
    expect(store.getState().round?.actionToken).toBe(armed.actionToken + 1)
    store.getState().callFoul(store.getState().round!.actionToken, 1_200)
    expect(store.getState().round?.explosionReason).toBe('foul')
    store.getState().replay(2_000)
    expect(store.getState().round?.phase).toBe('ACTIVE')
    store.getState().returnToPreRound()
    expect(store.getState().round?.phase).toBe('PLACEMENT')
    store.getState().reset()
    expect(store.getState().round).toBeNull()
  })

  it('snapshots the enabled category pool and uses only that pool for replay', () => {
    const store = createCategoryBombStore('category-bomb-custom-pool', () => 0, localStorage, () => 1_000)
    const categoryPool = [
      { id: 'family-sayings', label: 'Things relatives say' },
      { id: 'party-food', label: 'Foods served at a party' },
    ]

    store.getState().startSetup(names(3), 'fair-cycle', undefined, undefined, categoryPool)

    const session = store.getState().sessionsById[store.getState().activeSessionId!]
    expect(session.setup.categoryPool).toEqual(categoryPool)
    expect(store.getState().round).toMatchObject({ categoryId: 'family-sayings', categoryLabel: 'Things relatives say' })

    store.getState().arm(1_000)
    store.getState().callFoul(store.getState().round!.actionToken, 1_100)
    store.getState().replay(2_000)
    expect(store.getState().round).toMatchObject({ categoryId: 'party-food', categoryLabel: 'Foods served at a party' })
  })

  it('keeps a readable custom category label in session statistics', () => {
    const store = createCategoryBombStore('category-bomb-custom-stats', () => 0, localStorage, () => 1_000)
    store.getState().startSetup(names(3), 'fair-cycle', undefined, undefined, [
      { id: 'custom-opaque-123', label: 'Things grandparents say' },
    ])
    store.getState().arm(1_000)
    store.getState().callFoul(store.getState().round!.actionToken, 1_100)

    const session = store.getState().sessionsById[store.getState().activeSessionId!]
    expect(session.categoryStatsById['custom-opaque-123']).toEqual({
      label: 'Things grandparents say',
      bombsPlayed: 1,
      explosions: 1,
    })
  })

  it('preserves existing player statistics when renaming players and adding new ones', () => {
    const store = createCategoryBombStore('category-bomb-roster-edit', () => 0, localStorage, () => 1_000, undefined, () => 'editable-session')
    store.getState().createSession('Changing Crew')
    store.getState().startSetup(['Alex', 'Blair'], 'fair-cycle')
    const originalPlayers = store.getState().sessionsById['editable-session'].players
    store.getState().arm(1_000)
    const explodedPlayerId = store.getState().round!.currentPlayerId!
    store.getState().callFoul(store.getState().round!.actionToken, 1_100)
    store.getState().editSetup()

    store.getState().startSetup(['Alexandra', 'Blair', 'Casey'], 'fair-cycle')

    const session = store.getState().sessionsById['editable-session']
    expect(session.players).toEqual([
      { id: originalPlayers[0].id, name: 'Alexandra' },
      { id: originalPlayers[1].id, name: 'Blair' },
      { id: 'category-player-3', name: 'Casey' },
    ])
    expect(session.statsByPlayerId[explodedPlayerId]).toMatchObject({ bombsPlayed: 1, explosions: 1 })
    const safePlayerId = originalPlayers.find(({ id }) => id !== explodedPlayerId)!.id
    expect(session.statsByPlayerId[safePlayerId]).toMatchObject({ bombsPlayed: 1, explosions: 0 })
    expect(session.statsByPlayerId['category-player-3']).toEqual({
      bombsPlayed: 0,
      successfulAnswers: 0,
      explosions: 0,
      timerExplosions: 0,
      foulExplosions: 0,
      bestBomb: 0,
    })
    expect(store.getState().round?.settings.players.map(({ id, name }) => ({ id, name }))).toEqual(session.players)
  })

  it('restores legacy sessions with the built-in category pool', async () => {
    const storageName = 'category-bomb-category-pool-migration'
    const source = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_000, undefined, () => 'legacy-session')
    source.getState().createSession('Legacy Crew')
    source.getState().startSetup(names(3), 'fair-cycle')
    source.getState().abortRound()
    const saved = JSON.parse(localStorage.getItem(storageName)!)
    delete saved.state.sessionsById['legacy-session'].setup.categoryPool
    localStorage.setItem(storageName, JSON.stringify(saved))

    const restored = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_000)
    await restored.persist.rehydrate()

    expect(restored.getState().sessionsById['legacy-session'].setup.categoryPool).toContainEqual({ id: 'kitchen-things', label: 'Things in a kitchen' })
  })

  it('defaults the pass-time bonus off and retains an explicitly enabled range', () => {
    const store = createCategoryBombStore('category-bomb-bonus-settings', () => 0, localStorage, () => 1_000)
    store.getState().startSetup(names(3), 'fair-cycle')
    expect(store.getState().round?.settings).toMatchObject({
      passTimeBonusEnabled: false,
      passTimeBonusMinMs: 500,
      passTimeBonusMaxMs: 3_000,
    })

    store.getState().startSetup(names(3), 'chaos', {
      enabled: true,
      minMs: 1_200,
      maxMs: 2_400,
    })
    expect(store.getState().round?.settings).toMatchObject({
      passTimeBonusEnabled: true,
      passTimeBonusMinMs: 1_200,
      passTimeBonusMaxMs: 2_400,
    })
  })

  it('defaults the timer hidden at 60–120 seconds and retains a custom display and range', () => {
    const store = createCategoryBombStore('category-bomb-timer-settings', () => 0, localStorage, () => 1_000)
    store.getState().startSetup(names(3), 'fair-cycle')
    expect(store.getState().round?.settings).toMatchObject({
      timerDisplay: 'hidden',
      fuseMinSeconds: 60,
      fuseMaxSeconds: 120,
    })

    store.getState().startSetup(names(3), 'chaos', undefined, {
      display: 'both',
      minSeconds: 75,
      maxSeconds: 90,
    })
    expect(store.getState().round?.settings).toMatchObject({
      timerDisplay: 'both',
      fuseMinSeconds: 75,
      fuseMaxSeconds: 90,
    })
    expect(store.getState().sessionsById[store.getState().activeSessionId!].setup).toMatchObject({
      timerDisplay: 'both',
      fuseMinSeconds: 75,
      fuseMaxSeconds: 90,
    })
  })

  it('defaults Category Shuffle off and uses the saved pool for Every pass changes', () => {
    const store = createCategoryBombStore('category-bomb-category-shuffle', () => 0, localStorage, () => 1_000)
    const categoryPool = [
      { id: 'first', label: 'First category' },
      { id: 'second', label: 'Second category' },
    ]
    store.getState().startSetup(names(3), 'fair-cycle')
    expect(store.getState().round?.settings).toMatchObject({
      categoryChangeMode: 'off',
      categoryChangeChancePercent: 50,
    })

    store.getState().startSetup(names(3), 'fair-cycle', undefined, undefined, categoryPool, {
      mode: 'always',
      chancePercent: 50,
    })
    store.getState().arm(1_000)
    const initialCategoryId = store.getState().round!.categoryId
    store.getState().acceptAnswer(store.getState().round!.actionToken, 1_100)

    expect(store.getState().round?.categoryId).not.toBe(initialCategoryId)
    expect(store.getState().sessionsById[store.getState().activeSessionId!].setup).toMatchObject({
      categoryChangeMode: 'always',
      categoryChangeChancePercent: 50,
    })

    store.getState().callFoul(store.getState().round!.actionToken, 1_200)
    expect(store.getState().sessionsById[store.getState().activeSessionId!].categoryStatsById).toEqual({
      first: { label: 'First category', bombsPlayed: 1, explosions: 0 },
      second: { label: 'Second category', bombsPlayed: 1, explosions: 1 },
    })
  })

  it('rejects a guaranteed Category Shuffle setup with fewer than two categories', () => {
    const store = createCategoryBombStore('category-bomb-category-shuffle-minimum', () => 0, localStorage, () => 1_000)

    expect(() => store.getState().startSetup(names(3), 'fair-cycle', undefined, undefined, [
      { id: 'only', label: 'Only category' },
    ], { mode: 'always', chancePercent: 50 })).toThrow('Category Shuffle needs at least two enabled categories.')
    expect(store.getState().round).toBeNull()
  })

  it('rejects empty, malformed, and duplicate submitted category pools instead of substituting defaults', () => {
    const store = createCategoryBombStore('category-bomb-invalid-category-pools', () => 0, localStorage, () => 1_000)
    const start = (pool: Array<{ id: string; label: string }>) => store.getState().startSetup(
      names(3), 'fair-cycle', undefined, undefined, pool, { mode: 'always', chancePercent: 50 },
    )

    expect(() => start([])).toThrow('Choose at least one valid category.')
    expect(() => start([{ id: 'same', label: 'One' }, { id: 'same', label: 'Two' }])).toThrow('Choose at least one valid category.')
    expect(store.getState().round).toBeNull()
  })

  it('isolates malformed saved sessions and completes hydration for the remaining sessions', async () => {
    const storageName = 'category-bomb-malformed-session-isolation'
    const ids = ['valid-session', 'broken-session']
    const source = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_000, undefined, () => ids.shift()!)
    source.getState().createSession('Valid')
    source.getState().startSetup(names(3), 'fair-cycle')
    source.getState().createSession('Broken')
    source.getState().startSetup(names(3), 'fair-cycle')
    const saved = JSON.parse(localStorage.getItem(storageName)!)
    saved.state.sessionsById['broken-session'].setup.categoryChangeChancePercent = { toString: null }
    localStorage.setItem(storageName, JSON.stringify(saved))

    const restored = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_100)
    await restored.persist.rehydrate()

    expect(restored.persist.hasHydrated()).toBe(true)
    expect(Object.keys(restored.getState().sessionsById)).toEqual(['valid-session'])
    expect(restored.getState().sessionsById['valid-session'].name).toBe('Valid')
  })

  it('preserves session history but clears an impossible shuffled round recovered with one category', async () => {
    const storageName = 'category-bomb-shuffle-pool-recovery'
    const source = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_000, undefined, () => 'shuffle-session')
    source.getState().createSession('Shuffle crew')
    source.getState().startSetup(names(3), 'fair-cycle', undefined, undefined, [
      { id: 'first', label: 'First' },
      { id: 'second', label: 'Second' },
    ], { mode: 'always', chancePercent: 50 })
    const saved = JSON.parse(localStorage.getItem(storageName)!)
    saved.state.sessionsById['shuffle-session'].completedBombs = 4
    saved.state.sessionsById['shuffle-session'].setup.categoryPool = [{ id: 'first', label: 'First' }]
    localStorage.setItem(storageName, JSON.stringify(saved))

    const restored = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_100)
    await restored.persist.rehydrate()

    const session = restored.getState().sessionsById['shuffle-session']
    expect(session.completedBombs).toBe(4)
    expect(session.setup.categoryPool).toEqual([{ id: 'first', label: 'First' }])
    expect(session.currentRound).toBeNull()
    expect(restored.getState().round).toBeNull()
  })

  it('migrates saved sessions and rounds to Category Shuffle off with current-category history', async () => {
    const storageName = 'category-bomb-category-shuffle-migration'
    const source = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_000, undefined, () => 'legacy-session')
    source.getState().createSession('Legacy')
    source.getState().startSetup(names(3), 'fair-cycle')
    source.getState().arm(1_000)
    const saved = JSON.parse(localStorage.getItem(storageName)!)
    saved.version = 4
    const session = saved.state.sessionsById['legacy-session']
    delete session.setup.categoryChangeMode
    delete session.setup.categoryChangeChancePercent
    delete session.currentRound.settings.categoryChangeMode
    delete session.currentRound.settings.categoryChangeChancePercent
    delete session.currentRound.categoryHistory
    delete saved.state.round.settings.categoryChangeMode
    delete saved.state.round.settings.categoryChangeChancePercent
    delete saved.state.round.categoryHistory
    localStorage.setItem(storageName, JSON.stringify(saved))

    const restored = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_100)
    await restored.persist.rehydrate()

    expect(restored.getState().round?.settings).toMatchObject({ categoryChangeMode: 'off', categoryChangeChancePercent: 50 })
    expect(restored.getState().round?.categoryHistory).toEqual([{
      id: restored.getState().round?.categoryId,
      label: restored.getState().round?.categoryLabel,
    }])
  })

  it('migrates v2 active and setup-only sessions to hidden player-scaled fuse ranges', async () => {
    const storageName = 'category-bomb-v2-timer-migration'
    const ids = ['active-session', 'setup-session']
    const source = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_000, undefined, () => ids.shift()!)
    source.getState().createSession('Active')
    source.getState().startSetup(names(3), 'fair-cycle')
    source.getState().arm(1_000)
    source.getState().createSession('Setup only')
    source.getState().startSetup(names(4), 'fair-cycle')
    source.getState().abortRound()

    const saved = JSON.parse(localStorage.getItem(storageName)!)
    saved.version = 2
    type SavedSessionFixture = { setup: Record<string, unknown>; currentRound: { settings: Record<string, unknown> } | null }
    for (const session of Object.values(saved.state.sessionsById) as SavedSessionFixture[]) {
      delete session.setup.timerDisplay
      delete session.setup.fuseMinSeconds
      delete session.setup.fuseMaxSeconds
      if (session.currentRound) {
        delete session.currentRound.settings.timerDisplay
        delete session.currentRound.settings.fuseMinSeconds
        delete session.currentRound.settings.fuseMaxSeconds
      }
    }
    const activeRound = saved.state.sessionsById['active-session'].currentRound
    delete activeRound.settings.timerDisplay
    delete activeRound.settings.fuseMinSeconds
    delete activeRound.settings.fuseMaxSeconds
    saved.state.round = activeRound
    saved.state.activeSessionId = 'active-session'
    localStorage.setItem(storageName, JSON.stringify(saved))

    const restored = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_200)
    await restored.persist.rehydrate()
    expect(restored.getState().round?.settings).toMatchObject({ timerDisplay: 'hidden', fuseMinSeconds: 29, fuseMaxSeconds: 45 })
    expect(restored.getState().sessionsById['setup-session'].setup).toMatchObject({ timerDisplay: 'hidden', fuseMinSeconds: 32, fuseMaxSeconds: 50 })
  })

  it('uses ready mode and null seats for thirteen or more players', () => {
    const store = createCategoryBombStore('category-bomb-large', () => 0, localStorage, () => 1_000)
    store.getState().startSetup(names(13), 'chaos')
    expect(store.getState().round).toMatchObject({ phase: 'READY', displayMode: 'name-only' })
    expect(store.getState().round?.settings.players.every((player) => player.seat === null)).toBe(true)
    store.getState().arm(1_000)
    store.getState().returnToPreRound()
    expect(store.getState().round?.phase).toBe('READY')
  })

  it('reconciles the same current player as exploded when hydration occurs after the deadline', async () => {
    let now = 1_000
    const source = createCategoryBombStore('category-bomb-recovery', () => 0, localStorage, () => now)
    source.getState().startSetup(names(3), 'fair-cycle')
    source.getState().arm(now)
    const currentPlayerId = source.getState().round?.currentPlayerId
    now = source.getState().round!.deadlineMs! + 1

    const restored = createCategoryBombStore('category-bomb-recovery', () => 0, localStorage, () => now)
    await restored.persist.rehydrate()
    expect(restored.getState().round).toMatchObject({
      phase: 'EXPLODED',
      explodedPlayerId: currentPlayerId,
      explosionReason: 'timer',
    })
  })

  it('drops malformed Category Bomb state without touching other storage', async () => {
    localStorage.setItem('unrelated', 'keep')
    localStorage.setItem('category-bomb-corrupt', JSON.stringify({ state: { round: { phase: 'ACTIVE' } }, version: 1 }))
    const restored = createCategoryBombStore('category-bomb-corrupt', () => 0, localStorage, () => 1_000)
    await restored.persist.rehydrate()
    expect(restored.getState().round).toBeNull()
    expect(localStorage.getItem('unrelated')).toBe('keep')
  })

  it('drops a persisted round with an invalid retained pass-time bonus range', async () => {
    const source = createCategoryBombStore('category-bomb-invalid-bonus', () => 0, localStorage, () => 1_000)
    source.getState().startSetup(names(3), 'fair-cycle')
    const saved = JSON.parse(localStorage.getItem('category-bomb-invalid-bonus')!)
    saved.state.round.settings.passTimeBonusMinMs = 3_000
    saved.state.round.settings.passTimeBonusMaxMs = 500
    localStorage.setItem('category-bomb-invalid-bonus', JSON.stringify(saved))

    const restored = createCategoryBombStore('category-bomb-invalid-bonus', () => 0, localStorage, () => 1_000)
    await restored.persist.rehydrate()
    expect(restored.getState().round).toBeNull()
  })

  it('drops one saved session with invalid setup without deleting valid sessions', async () => {
    const ids = ['valid-session', 'broken-session']
    const source = createCategoryBombStore('category-bomb-session-validation', () => 0, localStorage, () => 1_000, undefined, () => ids.shift()!)
    source.getState().createSession('Valid')
    source.getState().startSetup(['Alex', 'Blair'], 'fair-cycle')
    source.getState().createSession('Broken')
    source.getState().startSetup(['Casey', 'Devon'], 'chaos')
    const saved = JSON.parse(localStorage.getItem('category-bomb-session-validation')!)
    saved.state.sessionsById['broken-session'].setup.turnPolicy = 'alien'
    saved.state.sessionsById['broken-session'].currentRound = null
    saved.state.activeSessionId = null
    saved.state.round = null
    localStorage.setItem('category-bomb-session-validation', JSON.stringify(saved))

    const restored = createCategoryBombStore('category-bomb-session-validation', () => 0, localStorage, () => 1_000)
    await restored.persist.rehydrate()
    expect(Object.keys(restored.getState().sessionsById)).toEqual(['valid-session'])
  })

  it('clears a corrupt active round while preserving its saved roster and statistics', async () => {
    const storageName = 'category-bomb-corrupt-active-only'
    const source = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_000, undefined, () => 'saved-session')
    source.getState().createSession('Bomb Crew')
    source.getState().startSetup(names(3), 'fair-cycle')
    const saved = JSON.parse(localStorage.getItem(storageName)!)
    saved.state.round.phase = 'ALIEN'
    saved.state.sessionsById['saved-session'].currentRound.phase = 'ALIEN'
    localStorage.setItem(storageName, JSON.stringify(saved))

    const restored = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_000)
    await restored.persist.rehydrate()

    expect(restored.getState().sessionsById['saved-session']).toMatchObject({ name: 'Bomb Crew', currentRound: null })
    expect(restored.getState().sessionsById['saved-session'].players).toHaveLength(3)
    expect(restored.getState().round).toBeNull()
  })

  it('rejects a self-valid top-level round whose roster differs from its saved session', async () => {
    const storageName = 'category-bomb-mismatched-active-roster'
    const source = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_000, undefined, () => 'saved-session')
    source.getState().createSession('Bomb Crew')
    source.getState().startSetup(names(3), 'fair-cycle')
    const saved = JSON.parse(localStorage.getItem(storageName)!)
    saved.state.round.settings.players[0].name = 'Intruder'
    localStorage.setItem(storageName, JSON.stringify(saved))

    const restored = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_000)
    await restored.persist.rehydrate()
    expect(restored.getState().sessionsById['saved-session']).toMatchObject({ name: 'Bomb Crew', currentRound: null })
    expect(restored.getState().sessionsById['saved-session'].players[0].name).toBe('Player 1')
  })

  it('clears the prior pass bonus feedback when hydrating an active round', async () => {
    const source = createCategoryBombStore('category-bomb-feedback-reset', () => 0, localStorage, () => 1_000)
    source.getState().startSetup(names(3), 'fair-cycle', { enabled: true, minMs: 500, maxMs: 500 })
    source.getState().arm(1_000)
    source.getState().acceptAnswer(source.getState().round!.actionToken, 1_100)
    expect(source.getState().round?.lastAppliedPassBonusMs).toBe(500)

    const restored = createCategoryBombStore('category-bomb-feedback-reset', () => 0, localStorage, () => 1_200)
    await restored.persist.rehydrate()
    expect(restored.getState().round?.lastAppliedPassBonusMs).toBe(0)
  })

  it('migrates a complete legacy active round to the former fixed pass bonus', async () => {
    const storageName = 'category-bomb-legacy-round'
    const source = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_000)
    source.getState().startSetup(names(3), 'fair-cycle', { enabled: true, minMs: 1_500, maxMs: 1_500 })
    source.getState().arm(1_000)
    source.getState().acceptAnswer(source.getState().round!.actionToken, 1_100)
    const before = source.getState().round!
    const saved = JSON.parse(localStorage.getItem(storageName)!)
    delete saved.state.round.settings.passTimeBonusEnabled
    delete saved.state.round.settings.passTimeBonusMinMs
    delete saved.state.round.settings.passTimeBonusMaxMs
    delete saved.state.round.lastAppliedPassBonusMs
    localStorage.setItem(storageName, JSON.stringify(saved))

    const restored = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_200)
    await restored.persist.rehydrate()
    expect(restored.getState().round).toMatchObject({
      currentPlayerId: before.currentPlayerId,
      deadlineMs: before.deadlineMs,
      extensionGrantedMs: 1_500,
      lastAppliedPassBonusMs: 0,
      settings: {
        passTimeBonusEnabled: true,
        passTimeBonusMinMs: 1_500,
        passTimeBonusMaxMs: 1_500,
      },
    })
  })

  it('recovers a legacy exploded round without inventing retroactive statistics', async () => {
    const storageName = 'category-bomb-legacy-exploded'
    const source = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_000)
    source.getState().startSetup(names(3), 'fair-cycle')
    source.getState().arm(1_000)
    source.getState().callFoul(source.getState().round!.actionToken, 1_100)
    const legacyRound = structuredClone(source.getState().round!) as unknown as Record<string, unknown>
    delete legacyRound.startedAtMs
    delete legacyRound.acceptedAnswerPlayerIds
    delete legacyRound.statsRecorded
    localStorage.setItem(storageName, JSON.stringify({ state: { round: legacyRound }, version: 1 }))

    const restored = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_200, undefined, () => 'recovered')
    await restored.persist.rehydrate()

    expect(restored.getState().sessionsById.recovered).toMatchObject({
      name: 'Recovered Category Bomb',
      completedBombs: 0,
      totalSuccessfulAnswers: 0,
      currentRound: { phase: 'EXPLODED', statsRecorded: true },
    })
  })

  it('drops a persisted round whose cumulative extension is off the 0.1-second grid', async () => {
    const storageName = 'category-bomb-invalid-extension-grid'
    const source = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_000)
    source.getState().startSetup(names(3), 'fair-cycle')
    const saved = JSON.parse(localStorage.getItem(storageName)!)
    saved.state.round.extensionGrantedMs = 14_950
    localStorage.setItem(storageName, JSON.stringify(saved))

    const restored = createCategoryBombStore(storageName, () => 0, localStorage, () => 1_000)
    await restored.persist.rehydrate()
    expect(restored.getState().round).toBeNull()
  })

  it('drops an active snapshot whose fair-cycle queue contains an unknown player', async () => {
    const source = createCategoryBombStore('category-bomb-invalid-queue', () => 0, localStorage, () => 1_000)
    source.getState().startSetup(names(3), 'fair-cycle')
    source.getState().arm(1_000)
    const saved = JSON.parse(localStorage.getItem('category-bomb-invalid-queue')!)
    saved.state.round.remainingCyclePlayerIds = ['missing-player']
    localStorage.setItem('category-bomb-invalid-queue', JSON.stringify(saved))

    const restored = createCategoryBombStore('category-bomb-invalid-queue', () => 0, localStorage, () => 1_000)
    await restored.persist.rehydrate()
    expect(restored.getState().round).toBeNull()
  })
})
