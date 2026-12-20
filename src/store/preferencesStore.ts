import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import { persist, type StateStorage } from 'zustand/middleware'
import { DEFAULT_APPEARANCE, normalizeAppearance, type AppearanceMode } from '../theme/appearance'

export interface PreferencesState {
  defaultDiscussionSeconds: number | null
  installPromptDismissed: boolean
  soundEnabled: boolean
  hapticsEnabled: boolean
  appearance: AppearanceMode
  setDefaultDiscussionSeconds: (seconds: number | null) => void
  dismissInstallPrompt: () => void
  setSoundEnabled: (enabled: boolean) => void
  setHapticsEnabled: (enabled: boolean) => void
  setAppearance: (appearance: AppearanceMode) => void
}

function jsonStorage(storage: StateStorage) {
  return {
    getItem: (name: string) => {
      try {
        return Promise.resolve(storage.getItem(name)).then((value) => value ? JSON.parse(value) : null).catch(() => null)
      } catch {
        return Promise.resolve(null)
      }
    },
    setItem: (name: string, value: unknown) => {
      try {
        return Promise.resolve(storage.setItem(name, JSON.stringify(value))).catch(() => undefined)
      } catch {
        return Promise.resolve(undefined)
      }
    },
    removeItem: (name: string) => {
      try {
        return Promise.resolve(storage.removeItem(name)).catch(() => undefined)
      } catch {
        return Promise.resolve(undefined)
      }
    },
  }
}

export function createPreferencesStore(
  storageName = 'moldyparty-preferences',
  storage: StateStorage = localStorage,
) {
  return createStore<PreferencesState>()(persist((set) => ({
    defaultDiscussionSeconds: 180,
    installPromptDismissed: false,
    soundEnabled: true,
    hapticsEnabled: true,
    appearance: DEFAULT_APPEARANCE,
    setDefaultDiscussionSeconds: (seconds) => set({ defaultDiscussionSeconds: seconds }),
    dismissInstallPrompt: () => set({ installPromptDismissed: true }),
    setSoundEnabled: (enabled) => set({ soundEnabled: enabled }),
    setHapticsEnabled: (enabled) => set({ hapticsEnabled: enabled }),
    setAppearance: (appearance) => set({ appearance: normalizeAppearance(appearance) }),
  }), {
    name: storageName,
    storage: jsonStorage(storage),
    version: 3,
    migrate: (persisted) => {
      const saved = persisted && typeof persisted === 'object' ? persisted as Partial<PreferencesState> : {}
      return {
        ...saved,
        soundEnabled: typeof saved.soundEnabled === 'boolean' ? saved.soundEnabled : true,
        hapticsEnabled: typeof saved.hapticsEnabled === 'boolean' ? saved.hapticsEnabled : true,
        appearance: normalizeAppearance(saved.appearance),
      }
    },
    merge: (persisted, current) => {
      const saved = persisted && typeof persisted === 'object' ? persisted as Partial<PreferencesState> : {}
      return {
        ...current,
        ...saved,
        appearance: normalizeAppearance(saved.appearance),
      }
    },
  }))
}

export const preferencesStore = createPreferencesStore()

export function usePreferencesStore<T>(selector: (state: PreferencesState) => T): T {
  return useStore(preferencesStore, selector)
}
