import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import { persist, type StateStorage } from 'zustand/middleware'
import { safeBrowserStorage } from './safeStorage'
import {
  acceptCategoryBombAnswer,
  armCategoryBombRound,
  callCategoryBombFoul,
  createCategoryBombRound,
  deriveCategoryBombDisplayMode,
  replayCategoryBombRound,
  swapCategoryBombSeats,
  syncCategoryBombClock,
  validateCategoryBombSettings,
  type CategoryBombRound,
  type CategoryBombSettings,
  type CategoryBombCategoryChangeMode,
  type CategoryBombTimerDisplay,
  type CategoryBombTurnPolicy,
} from '../domain/categoryBomb'
import { categoryBombPrompts, type CategoryBombPrompt } from '../domain/categoryBombCategories'
import {
  calculateCategoryBombRoundStats,
  emptyCategoryBombPlayerStats,
  type CategoryBombPlayerStats,
} from '../domain/categoryBombStats'

export interface CategoryBombPassTimeBonusDraft {
  enabled: boolean
  minMs: number
  maxMs: number
}

export interface CategoryBombTimerSettingsDraft {
  display: CategoryBombTimerDisplay
  minSeconds: number
  maxSeconds: number
}

export interface CategoryBombCategoryShuffleDraft {
  mode: CategoryBombCategoryChangeMode
  chancePercent: number
}

export interface CategoryBombSessionSetup {
  turnPolicy: CategoryBombTurnPolicy
  passTimeBonusEnabled: boolean
  passTimeBonusMinMs: number
  passTimeBonusMaxMs: number
  timerDisplay: CategoryBombTimerDisplay
  fuseMinSeconds: number
  fuseMaxSeconds: number
  categoryChangeMode: CategoryBombCategoryChangeMode
  categoryChangeChancePercent: number
  categoryPool: CategoryBombPrompt[]
}

export interface CategoryBombCategoryStats {
  label: string
  bombsPlayed: number
  explosions: number
}

export interface CategoryBombSessionRecord {
  id: string
  name: string
  createdAt: string
  updatedAt: string
  completedBombs: number
  totalSuccessfulAnswers: number
  longestBomb: number
  timerExplosions: number
  foulExplosions: number
  players: Array<{ id: string; name: string }>
  setup: CategoryBombSessionSetup
  statsByPlayerId: Record<string, CategoryBombPlayerStats>
  categoryStatsById: Record<string, CategoryBombCategoryStats>
  currentRound: CategoryBombRound | null
}

export const DEFAULT_CATEGORY_BOMB_PASS_TIME_BONUS: CategoryBombPassTimeBonusDraft = {
  enabled: false,
  minMs: 500,
  maxMs: 3_000,
}

export const DEFAULT_CATEGORY_BOMB_TIMER: CategoryBombTimerSettingsDraft = {
  display: 'hidden',
  minSeconds: 60,
  maxSeconds: 120,
}

export const DEFAULT_CATEGORY_BOMB_CATEGORY_SHUFFLE: CategoryBombCategoryShuffleDraft = {
  mode: 'off',
  chancePercent: 50,
}

export interface CategoryBombStoreState {
  round: CategoryBombRound | null
  sessionsById: Record<string, CategoryBombSessionRecord>
  activeSessionId: string | null
  pendingSessionName: string | null
  createSession: (name: string) => void
  continueSession: (sessionId: string) => void
  renameSession: (sessionId: string, name: string) => void
  deleteSession: (sessionId: string) => void
  abortRound: () => void
  editSetup: () => void
  startSetup: (playerNames: string[], turnPolicy: CategoryBombTurnPolicy, passTimeBonus?: CategoryBombPassTimeBonusDraft, timer?: CategoryBombTimerSettingsDraft, categoryPool?: CategoryBombPrompt[], categoryShuffle?: CategoryBombCategoryShuffleDraft) => void
  swapSeats: (firstPlayerId: string, secondPlayerId: string) => void
  arm: (now?: number) => void
  acceptAnswer: (actionToken: number, now?: number) => void
  callFoul: (actionToken: number, now?: number) => void
  syncClock: (now?: number) => void
  replay: (now?: number) => void
  returnToPreRound: () => void
  reset: () => void
  recover: (now?: number) => void
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

function parseCategoryPool(value: unknown): CategoryBombPrompt[] | null {
  if (!Array.isArray(value) || value.length === 0) return null
  const prompts = value.flatMap((candidate) => isRecord(candidate)
    && typeof candidate.id === 'string' && candidate.id.trim()
    && typeof candidate.label === 'string' && candidate.label.trim()
    ? [{ id: candidate.id.trim(), label: candidate.label.trim() }]
    : [])
  if (prompts.length !== value.length || new Set(prompts.map((prompt) => prompt.id)).size !== prompts.length) {
    return null
  }
  return prompts
}

function strictNumber(value: unknown, fallback?: number): number {
  if (typeof value === 'number') return value
  return fallback ?? Number.NaN
}

function supportsCategoryShuffle(setup: Pick<CategoryBombSessionSetup, 'categoryChangeMode' | 'categoryPool'>): boolean {
  return setup.categoryChangeMode === 'off' || setup.categoryPool.length >= 2
}

const categoryBombSeats = new Set([
  'top-left', 'top-center', 'top-right', 'right-top', 'right-center', 'right-bottom',
  'bottom-right', 'bottom-center', 'bottom-left', 'left-bottom', 'left-center', 'left-top',
])

function legacyTimerSettings(playerCount: number): Pick<CategoryBombSettings, 'timerDisplay' | 'fuseMinSeconds' | 'fuseMaxSeconds'> {
  return {
    timerDisplay: 'hidden',
    fuseMinSeconds: 20 + 3 * playerCount,
    fuseMaxSeconds: 30 + 5 * playerCount,
  }
}

function migrateLegacyRound(value: unknown): unknown {
  if (!isRecord(value) || !isRecord(value.settings)) return value
  let migrated: Record<string, unknown> = value
  const hasNoPassBonusSettings = !('passTimeBonusEnabled' in value.settings)
    && !('passTimeBonusMinMs' in value.settings)
    && !('passTimeBonusMaxMs' in value.settings)
  if (hasNoPassBonusSettings && !('lastAppliedPassBonusMs' in value)) {
    migrated = {
      ...migrated,
      settings: {
        ...value.settings,
        passTimeBonusEnabled: true,
        passTimeBonusMinMs: 1_500,
        passTimeBonusMaxMs: 1_500,
      },
      lastAppliedPassBonusMs: 0,
    }
  }
  if (isRecord(migrated.settings) && !('timerDisplay' in migrated.settings) && Array.isArray(migrated.settings.players)) {
    migrated = {
      ...migrated,
      settings: {
        ...migrated.settings,
        ...legacyTimerSettings(migrated.settings.players.length),
      },
    }
  }
  if (isRecord(migrated.settings) && (!('categoryChangeMode' in migrated.settings) || !('categoryChangeChancePercent' in migrated.settings))) {
    migrated = {
      ...migrated,
      settings: {
        ...migrated.settings,
        categoryChangeMode: 'off',
        categoryChangeChancePercent: 50,
      },
    }
  }
  if (!('categoryHistory' in migrated) && typeof migrated.categoryId === 'string' && typeof migrated.categoryLabel === 'string') {
    migrated = { ...migrated, categoryHistory: [{ id: migrated.categoryId, label: migrated.categoryLabel }] }
  }
  if (!('acceptedAnswerPlayerIds' in migrated)) migrated = { ...migrated, acceptedAnswerPlayerIds: [] }
  if (!('startedAtMs' in migrated)) migrated = { ...migrated, startedAtMs: null }
  if (!('statsRecorded' in migrated)) migrated = { ...migrated, statsRecorded: migrated.phase === 'EXPLODED' }
  return migrated
}

function isRecoverableRound(value: unknown): value is CategoryBombRound {
  if (!isRecord(value) || !['PLACEMENT', 'READY', 'ACTIVE', 'EXPLODED'].includes(String(value.phase))) return false
  if (!isRecord(value.settings) || !Array.isArray(value.settings.players)) return false
  const players = value.settings.players.flatMap((player) => isRecord(player) && typeof player.id === 'string' && typeof player.name === 'string'
    ? [{ id: player.id, name: player.name, seat: player.seat }]
    : [])
  if (players.length !== value.settings.players.length) return false
  const settings = {
    turnPolicy: value.settings.turnPolicy,
    passTimeBonusEnabled: value.settings.passTimeBonusEnabled,
    passTimeBonusMinMs: value.settings.passTimeBonusMinMs,
    passTimeBonusMaxMs: value.settings.passTimeBonusMaxMs,
    timerDisplay: value.settings.timerDisplay,
    fuseMinSeconds: value.settings.fuseMinSeconds,
    fuseMaxSeconds: value.settings.fuseMaxSeconds,
    categoryChangeMode: value.settings.categoryChangeMode,
    categoryChangeChancePercent: value.settings.categoryChangeChancePercent,
    players,
  } as CategoryBombSettings
  if (validateCategoryBombSettings(settings).length > 0) return false
  const displayMode = deriveCategoryBombDisplayMode(players.length)
  if (value.displayMode !== displayMode) return false
  if (displayMode === 'name-only' && players.some((player) => player.seat !== null)) return false
  if (displayMode === 'radial') {
    const usedSeats = players.map((player) => player.seat)
    if (usedSeats.some((seat) => typeof seat !== 'string' || !categoryBombSeats.has(seat)) || new Set(usedSeats).size !== players.length) return false
  }
  if (typeof value.id !== 'string' || !value.id || typeof value.categoryId !== 'string' || !value.categoryId || typeof value.categoryLabel !== 'string' || !value.categoryLabel) return false
  if (!Array.isArray(value.categoryHistory) || value.categoryHistory.length === 0 || value.categoryHistory.some((category) => !isRecord(category) || typeof category.id !== 'string' || !category.id || typeof category.label !== 'string' || !category.label)) return false
  const lastCategory = value.categoryHistory[value.categoryHistory.length - 1] as Record<string, unknown>
  if (lastCategory.id !== value.categoryId || lastCategory.label !== value.categoryLabel) return false
  if (!Array.isArray(value.remainingCyclePlayerIds) || typeof value.actionToken !== 'number' || !Number.isInteger(value.actionToken) || value.actionToken < 0) return false
  if (typeof value.extensionGrantedMs !== 'number' || !Number.isFinite(value.extensionGrantedMs) || value.extensionGrantedMs < 0 || value.extensionGrantedMs > 15_000 || !Number.isInteger(value.extensionGrantedMs / 100)) return false
  if (typeof value.lastAppliedPassBonusMs !== 'number' || !Number.isFinite(value.lastAppliedPassBonusMs) || value.lastAppliedPassBonusMs < 0 || value.lastAppliedPassBonusMs > 10_000 || !Number.isInteger(value.lastAppliedPassBonusMs / 100)) return false
  if (value.lastAppliedPassBonusMs > value.extensionGrantedMs) return false
  if (!Array.isArray(value.acceptedAnswerPlayerIds) || typeof value.statsRecorded !== 'boolean') return false
  if (!(value.startedAtMs === null || (typeof value.startedAtMs === 'number' && Number.isFinite(value.startedAtMs)))) return false
  const playerIds = new Set(players.map((player) => player.id))
  if (value.acceptedAnswerPlayerIds.some((id) => typeof id !== 'string' || !playerIds.has(id))) return false
  const queue = value.remainingCyclePlayerIds
  if (queue.some((id) => typeof id !== 'string' || !playerIds.has(id)) || new Set(queue).size !== queue.length) return false
  if (value.settings.turnPolicy === 'chaos' && queue.length > 0) return false
  const expectedSetupPhase = displayMode === 'radial' ? 'PLACEMENT' : 'READY'
  if ((value.phase === 'PLACEMENT' || value.phase === 'READY') && value.phase !== expectedSetupPhase) return false
  if ((value.phase === 'PLACEMENT' || value.phase === 'READY') && (
    value.currentPlayerId !== null || queue.length > 0 || value.deadlineMs !== null
    || value.explodedPlayerId !== null || value.explosionReason !== null || value.startedAtMs !== null
    || value.acceptedAnswerPlayerIds.length > 0 || value.statsRecorded
  )) return false
  if (value.phase === 'ACTIVE') {
    if (typeof value.currentPlayerId !== 'string' || !playerIds.has(value.currentPlayerId) || typeof value.deadlineMs !== 'number' || !Number.isFinite(value.deadlineMs)) return false
    if (queue.includes(value.currentPlayerId) || value.explodedPlayerId !== null || value.explosionReason !== null || typeof value.startedAtMs !== 'number' || value.statsRecorded) return false
  }
  if (value.phase === 'EXPLODED') {
    if (typeof value.currentPlayerId !== 'string' || !playerIds.has(value.currentPlayerId) || value.deadlineMs !== null) return false
    if (typeof value.explodedPlayerId !== 'string' || !playerIds.has(value.explodedPlayerId) || value.explodedPlayerId !== value.currentPlayerId) return false
    if (!['timer', 'foul'].includes(String(value.explosionReason))) return false
  }
  return true
}

function isPlayerStats(value: unknown): value is CategoryBombPlayerStats {
  return isRecord(value)
    && isNonNegativeInteger(value.bombsPlayed)
    && isNonNegativeInteger(value.successfulAnswers)
    && isNonNegativeInteger(value.explosions)
    && isNonNegativeInteger(value.timerExplosions)
    && isNonNegativeInteger(value.foulExplosions)
    && isNonNegativeInteger(value.bestBomb)
}

function roundMatchesRoster(round: CategoryBombRound, players: Array<{ id: string; name: string }>): boolean {
  return round.settings.players.length === players.length
    && round.settings.players.every((player, index) => player.id === players[index].id && player.name === players[index].name)
}

function normalizeSession(id: string, value: unknown): CategoryBombSessionRecord | null {
  if (!isRecord(value) || value.id !== id || typeof value.name !== 'string' || !value.name.trim()) return null
  if (typeof value.createdAt !== 'string' || typeof value.updatedAt !== 'string' || !Array.isArray(value.players) || !isRecord(value.setup)) return null
  const players = value.players.flatMap((player) => isRecord(player) && typeof player.id === 'string' && typeof player.name === 'string'
    ? [{ id: player.id, name: player.name }]
    : [])
  if (players.length < 2 || players.length !== value.players.length || new Set(players.map((player) => player.id)).size !== players.length) return null
  if (![value.completedBombs, value.totalSuccessfulAnswers, value.longestBomb, value.timerExplosions, value.foulExplosions].every(isNonNegativeInteger)) return null
  const statsByPlayerId = value.statsByPlayerId
  if (!isRecord(statsByPlayerId) || !isRecord(value.categoryStatsById)) return null
  if (players.some((player) => !isPlayerStats(statsByPlayerId[player.id]))) return null
  if (Object.values(value.categoryStatsById).some((stats) => !isRecord(stats) || !isNonNegativeInteger(stats.bombsPlayed) || !isNonNegativeInteger(stats.explosions))) return null
  const categoryPool = 'categoryPool' in value.setup
    ? parseCategoryPool(value.setup.categoryPool)
    : categoryBombPrompts.map((prompt) => ({ ...prompt }))
  if (!categoryPool) return null
  const setup: CategoryBombSessionSetup = {
    turnPolicy: value.setup.turnPolicy as CategoryBombTurnPolicy,
    passTimeBonusEnabled: value.setup.passTimeBonusEnabled as boolean,
    passTimeBonusMinMs: strictNumber(value.setup.passTimeBonusMinMs),
    passTimeBonusMaxMs: strictNumber(value.setup.passTimeBonusMaxMs),
    timerDisplay: ('timerDisplay' in value.setup ? value.setup.timerDisplay : 'hidden') as CategoryBombTimerDisplay,
    fuseMinSeconds: strictNumber('fuseMinSeconds' in value.setup ? value.setup.fuseMinSeconds : legacyTimerSettings(players.length).fuseMinSeconds),
    fuseMaxSeconds: strictNumber('fuseMaxSeconds' in value.setup ? value.setup.fuseMaxSeconds : legacyTimerSettings(players.length).fuseMaxSeconds),
    categoryChangeMode: ('categoryChangeMode' in value.setup ? value.setup.categoryChangeMode : 'off') as CategoryBombCategoryChangeMode,
    categoryChangeChancePercent: strictNumber('categoryChangeChancePercent' in value.setup ? value.setup.categoryChangeChancePercent : 50),
    categoryPool,
  }
  if (validateCategoryBombSettings({ ...setup, players: players.map((player) => ({ ...player, seat: null })) }).length > 0) return null
  const categoryStatsById = Object.fromEntries(Object.entries(value.categoryStatsById).map(([categoryId, stats]) => {
    const record = stats as Record<string, unknown>
    const label = typeof record.label === 'string' && record.label.trim()
      ? record.label.trim()
      : setup.categoryPool.find((category) => category.id === categoryId)?.label ?? categoryId.replaceAll('-', ' ')
    return [categoryId, { label, bombsPlayed: record.bombsPlayed as number, explosions: record.explosions as number }]
  }))
  const currentCandidate = value.currentRound === null ? null : migrateLegacyRound(value.currentRound)
  let currentRound = currentCandidate === null ? null : isRecoverableRound(currentCandidate) ? currentCandidate : null
  if (currentRound && (!roundMatchesRoster(currentRound, players) || !supportsCategoryShuffle(setup))) currentRound = null
  return { ...value, id, name: value.name.trim(), players, setup, categoryStatsById, currentRound } as CategoryBombSessionRecord
}

function jsonStorage(storage: StateStorage) {
  return {
    getItem: (name: string) => Promise.resolve(storage.getItem(name)).then((value) => value ? JSON.parse(value) : null),
    setItem: (name: string, value: unknown) => Promise.resolve(storage.setItem(name, JSON.stringify(value))),
    removeItem: (name: string) => Promise.resolve(storage.removeItem(name)),
  }
}

function addPlayerStats(current: CategoryBombPlayerStats, delta: CategoryBombPlayerStats): CategoryBombPlayerStats {
  return {
    bombsPlayed: current.bombsPlayed + delta.bombsPlayed,
    successfulAnswers: current.successfulAnswers + delta.successfulAnswers,
    explosions: current.explosions + delta.explosions,
    timerExplosions: current.timerExplosions + delta.timerExplosions,
    foulExplosions: current.foulExplosions + delta.foulExplosions,
    bestBomb: Math.max(current.bestBomb, delta.bestBomb),
  }
}

function withCurrentRound(state: CategoryBombStoreState, round: CategoryBombRound | null, now: number): Partial<CategoryBombStoreState> {
  if (!state.activeSessionId || !state.sessionsById[state.activeSessionId]) return { round }
  const session = state.sessionsById[state.activeSessionId]
  const delta = round ? calculateCategoryBombRoundStats(round) : null
  if (!round || !delta) {
    return {
      round,
      sessionsById: { ...state.sessionsById, [session.id]: { ...session, currentRound: round } },
    }
  }
  const completedRound = { ...round, statsRecorded: true }
  const statsByPlayerId = Object.fromEntries(session.players.map((player) => [
    player.id,
    addPlayerStats(session.statsByPlayerId[player.id] ?? emptyCategoryBombPlayerStats(), delta.playerDeltas[player.id]),
  ]))
  const categoryStatsById = { ...session.categoryStatsById }
  for (const [categoryId, categoryDelta] of Object.entries(delta.categoryDeltas)) {
    const current = categoryStatsById[categoryId] ?? { label: categoryDelta.label, bombsPlayed: 0, explosions: 0 }
    categoryStatsById[categoryId] = {
      label: current.label,
      bombsPlayed: current.bombsPlayed + categoryDelta.bombsPlayed,
      explosions: current.explosions + categoryDelta.explosions,
    }
  }
  return {
    round: completedRound,
    sessionsById: {
      ...state.sessionsById,
      [session.id]: {
        ...session,
        updatedAt: new Date(now).toISOString(),
        completedBombs: session.completedBombs + delta.completedBombs,
        totalSuccessfulAnswers: session.totalSuccessfulAnswers + delta.totalSuccessfulAnswers,
        longestBomb: Math.max(session.longestBomb, delta.longestBomb),
        timerExplosions: session.timerExplosions + delta.timerExplosions,
        foulExplosions: session.foulExplosions + delta.foulExplosions,
        statsByPlayerId,
        categoryStatsById,
        currentRound: completedRound,
      },
    },
  }
}

export function createCategoryBombStore(
  storageName = 'moldyparty-category-bomb',
  random: () => number = Math.random,
  storage: StateStorage = safeBrowserStorage,
  clock: () => number = Date.now,
  prompts: CategoryBombPrompt[] = categoryBombPrompts,
  idFactory: () => string = () => globalThis.crypto?.randomUUID?.() ?? `category-session-${clock()}-${Math.floor(random() * 1_000_000)}`,
) {
  return createStore<CategoryBombStoreState>()(persist((set, get) => ({
    round: null,
    sessionsById: {},
    activeSessionId: null,
    pendingSessionName: null,
    createSession: (name) => set({ pendingSessionName: name.trim() || 'New Session', activeSessionId: null, round: null }),
    continueSession: (sessionId) => set((state) => {
      const session = state.sessionsById[sessionId]
      return session ? { activeSessionId: sessionId, pendingSessionName: null, round: session.currentRound } : state
    }),
    renameSession: (sessionId, name) => set((state) => {
      const session = state.sessionsById[sessionId]
      const trimmed = name.trim()
      if (!session || !trimmed) return state
      return { sessionsById: { ...state.sessionsById, [sessionId]: { ...session, name: trimmed, updatedAt: new Date(clock()).toISOString() } } }
    }),
    deleteSession: (sessionId) => set((state) => {
      if (!state.sessionsById[sessionId]) return state
      const sessionsById = { ...state.sessionsById }
      delete sessionsById[sessionId]
      const active = state.activeSessionId === sessionId
      return { sessionsById, activeSessionId: active ? null : state.activeSessionId, round: active ? null : state.round }
    }),
    abortRound: () => set((state) => ({ ...withCurrentRound(state, null, clock()), activeSessionId: null })),
    editSetup: () => set((state) => withCurrentRound(state, null, clock())),
    startSetup: (playerNames, turnPolicy, passTimeBonus = DEFAULT_CATEGORY_BOMB_PASS_TIME_BONUS, timer = DEFAULT_CATEGORY_BOMB_TIMER, categoryPool = prompts, categoryShuffle = DEFAULT_CATEGORY_BOMB_CATEGORY_SHUFFLE) => {
      const normalizedCategoryPool = parseCategoryPool(categoryPool)
      if (!normalizedCategoryPool) throw new Error('Choose at least one valid category.')
      if (categoryShuffle.mode !== 'off' && normalizedCategoryPool.length < 2) throw new Error('Category Shuffle needs at least two enabled categories.')
      set((state) => {
        const existing = state.activeSessionId ? state.sessionsById[state.activeSessionId] : null
        const sessionId = existing?.id ?? idFactory()
        const usedPlayerIds = new Set(existing?.players.map((player) => player.id) ?? [])
        const players = playerNames.map((name, index) => {
          const existingPlayer = existing?.players[index]
          if (existingPlayer) return { id: existingPlayer.id, name: name.trim() }
          let suffix = index + 1
          while (usedPlayerIds.has(`category-player-${suffix}`)) suffix += 1
          const id = `category-player-${suffix}`
          usedPlayerIds.add(id)
          return { id, name: name.trim() }
        })
        const statsByPlayerId = Object.fromEntries(players.map((player) => [
          player.id,
          existing?.statsByPlayerId[player.id] ?? emptyCategoryBombPlayerStats(),
        ]))
        const setup: CategoryBombSessionSetup = {
          turnPolicy,
          passTimeBonusEnabled: passTimeBonus.enabled,
          passTimeBonusMinMs: passTimeBonus.minMs,
          passTimeBonusMaxMs: passTimeBonus.maxMs,
          timerDisplay: timer.display,
          fuseMinSeconds: timer.minSeconds,
          fuseMaxSeconds: timer.maxSeconds,
          categoryChangeMode: categoryShuffle.mode,
          categoryChangeChancePercent: categoryShuffle.chancePercent,
          categoryPool: normalizedCategoryPool,
        }
        const round = createCategoryBombRound({ ...setup, players: players.map((player) => ({ ...player, seat: null })) }, setup.categoryPool, random)
        const timestamp = new Date(clock()).toISOString()
        const session: CategoryBombSessionRecord = existing ? {
          ...existing, players, setup, statsByPlayerId, currentRound: round, updatedAt: timestamp,
        } : {
          id: sessionId,
          name: state.pendingSessionName ?? `Session ${Object.keys(state.sessionsById).length + 1}`,
          createdAt: timestamp,
          updatedAt: timestamp,
          completedBombs: 0,
          totalSuccessfulAnswers: 0,
          longestBomb: 0,
          timerExplosions: 0,
          foulExplosions: 0,
          players,
          setup,
          statsByPlayerId,
          categoryStatsById: {},
          currentRound: round,
        }
        return { round, sessionsById: { ...state.sessionsById, [sessionId]: session }, activeSessionId: sessionId, pendingSessionName: null }
      })
    },
    swapSeats: (firstPlayerId, secondPlayerId) => set((state) => withCurrentRound(state, state.round ? swapCategoryBombSeats(state.round, firstPlayerId, secondPlayerId) : null, clock())),
    arm: (now = clock()) => set((state) => withCurrentRound(state, state.round ? armCategoryBombRound(state.round, random, now) : null, now)),
    acceptAnswer: (actionToken, now = clock()) => set((state) => {
      const session = state.activeSessionId ? state.sessionsById[state.activeSessionId] : null
      const categoryPool = session?.setup.categoryPool ?? prompts
      return withCurrentRound(state, state.round ? acceptCategoryBombAnswer(state.round, actionToken, now, random, categoryPool) : null, now)
    }),
    callFoul: (actionToken, now = clock()) => set((state) => withCurrentRound(state, state.round ? callCategoryBombFoul(state.round, actionToken, now) : null, now)),
    syncClock: (now = clock()) => {
      const state = get()
      if (!state.round) return
      const next = syncCategoryBombClock(state.round, now)
      if (next !== state.round) set(withCurrentRound(state, next, now))
    },
    replay: (now = clock()) => set((state) => {
      const session = state.activeSessionId ? state.sessionsById[state.activeSessionId] : null
      const categoryPool = session?.setup.categoryPool ?? prompts
      return withCurrentRound(state, state.round ? replayCategoryBombRound(state.round, categoryPool, random, now) : null, now)
    }),
    returnToPreRound: () => set((state) => {
      if (!state.round) return state
      const round: CategoryBombRound = {
        ...state.round,
        phase: state.round.displayMode === 'radial' ? 'PLACEMENT' : 'READY',
        currentPlayerId: null,
        remainingCyclePlayerIds: [],
        deadlineMs: null,
        extensionGrantedMs: 0,
        lastAppliedPassBonusMs: 0,
        actionToken: state.round.actionToken + 1,
        explodedPlayerId: null,
        explosionReason: null,
        startedAtMs: null,
        acceptedAnswerPlayerIds: [],
        statsRecorded: false,
      }
      return withCurrentRound(state, round, clock())
    }),
    reset: () => set((state) => ({ ...withCurrentRound(state, null, clock()), activeSessionId: null })),
    recover: (now = clock()) => {
      const state = get()
      if (state.round) set(withCurrentRound(state, syncCategoryBombClock(state.round, now), now))
    },
  }), {
    name: storageName,
    version: 5,
    storage: jsonStorage(storage),
    migrate: (persisted) => persisted,
    partialize: (state) => ({
      sessionsById: state.sessionsById,
      activeSessionId: state.activeSessionId,
      pendingSessionName: state.pendingSessionName,
      round: state.round,
    }),
    merge: (persisted, current) => {
      const saved = isRecord(persisted) ? persisted : {}
      const sessionsById = isRecord(saved.sessionsById)
        ? Object.fromEntries(Object.entries(saved.sessionsById).flatMap(([id, value]) => {
            try {
              const session = normalizeSession(id, value)
              return session ? [[id, session]] : []
            } catch {
              return []
            }
          }))
        : {}
      let activeSessionId = typeof saved.activeSessionId === 'string' && sessionsById[saved.activeSessionId] ? saved.activeSessionId : null
      if (activeSessionId && 'round' in saved) {
        const candidate = saved.round === null ? null : migrateLegacyRound(saved.round)
        const record = sessionsById[activeSessionId]
        const currentRound = candidate !== null && supportsCategoryShuffle(record.setup) && isRecoverableRound(candidate) && roundMatchesRoster(candidate, record.players)
          ? { ...candidate, lastAppliedPassBonusMs: 0 }
          : null
        sessionsById[activeSessionId] = { ...sessionsById[activeSessionId], currentRound }
      }
      if (Object.keys(sessionsById).length === 0) {
        const candidate = migrateLegacyRound(saved.round)
        if (isRecoverableRound(candidate)) {
          const recoveredRound = { ...candidate, lastAppliedPassBonusMs: 0 }
          const sessionId = idFactory()
          const timestamp = new Date(clock()).toISOString()
          const players = candidate.settings.players.map((player) => ({ id: player.id, name: player.name }))
          sessionsById[sessionId] = {
            id: sessionId,
            name: 'Recovered Category Bomb',
            createdAt: timestamp,
            updatedAt: timestamp,
            completedBombs: 0,
            totalSuccessfulAnswers: 0,
            longestBomb: 0,
            timerExplosions: 0,
            foulExplosions: 0,
            players,
            setup: {
              turnPolicy: candidate.settings.turnPolicy,
              passTimeBonusEnabled: candidate.settings.passTimeBonusEnabled,
              passTimeBonusMinMs: candidate.settings.passTimeBonusMinMs,
              passTimeBonusMaxMs: candidate.settings.passTimeBonusMaxMs,
              timerDisplay: candidate.settings.timerDisplay,
              fuseMinSeconds: candidate.settings.fuseMinSeconds,
              fuseMaxSeconds: candidate.settings.fuseMaxSeconds,
              categoryChangeMode: candidate.settings.categoryChangeMode,
              categoryChangeChancePercent: candidate.settings.categoryChangeChancePercent,
              categoryPool: categoryBombPrompts.map((prompt) => ({ ...prompt })),
            },
            statsByPlayerId: Object.fromEntries(players.map((player) => [player.id, emptyCategoryBombPlayerStats()])),
            categoryStatsById: {},
            currentRound: recoveredRound,
          }
          activeSessionId = sessionId
        }
      }
      const activeSession = activeSessionId ? sessionsById[activeSessionId] : null
      return {
        ...current,
        sessionsById,
        activeSessionId,
        pendingSessionName: typeof saved.pendingSessionName === 'string' ? saved.pendingSessionName : null,
        round: activeSession?.currentRound ?? null,
      }
    },
    onRehydrateStorage: () => (state) => state?.recover(clock()),
  }))
}

export const categoryBombStore = createCategoryBombStore()

export function useCategoryBombStore<T>(selector: (state: CategoryBombStoreState) => T): T {
  return useStore(categoryBombStore, selector)
}
