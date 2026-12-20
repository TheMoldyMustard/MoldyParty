import { beforeEach, describe, expect, it } from 'vitest'
import { createPreferencesStore } from './preferencesStore'

describe('preferences store', () => {
  beforeEach(() => localStorage.clear())

  it('hydrates version-one preferences with enabled feedback defaults', async () => {
    localStorage.setItem('preferences-migration-test', JSON.stringify({
      state: { defaultDiscussionSeconds: 240, installPromptDismissed: true },
      version: 1,
    }))

    const store = createPreferencesStore('preferences-migration-test', localStorage)
    await store.persist.rehydrate()

    expect(store.getState()).toMatchObject({
      defaultDiscussionSeconds: 240,
      installPromptDismissed: true,
      soundEnabled: true,
      hapticsEnabled: true,
      appearance: 'light',
    })
  })

  it('persists sound and haptics choices independently', () => {
    const store = createPreferencesStore('preferences-feedback-test', localStorage)
    store.getState().setSoundEnabled(false)
    store.getState().setHapticsEnabled(false)

    expect(store.getState()).toMatchObject({ soundEnabled: false, hapticsEnabled: false })
  })

  it('defaults new profiles to the light appearance', () => {
    const store = createPreferencesStore('preferences-appearance-default-test', localStorage)

    expect(store.getState()).toMatchObject({ appearance: 'light' })
  })

  it('hydrates a valid saved appearance while preserving existing preferences', async () => {
    localStorage.setItem('preferences-appearance-test', JSON.stringify({
      state: {
        defaultDiscussionSeconds: 240,
        installPromptDismissed: true,
        soundEnabled: false,
        hapticsEnabled: false,
        appearance: 'coquette',
      },
      version: 3,
    }))

    const store = createPreferencesStore('preferences-appearance-test', localStorage)
    await store.persist.rehydrate()

    expect(store.getState()).toMatchObject({
      defaultDiscussionSeconds: 240,
      installPromptDismissed: true,
      soundEnabled: false,
      hapticsEnabled: false,
      appearance: 'coquette',
    })
  })

  it('falls back to light when a saved appearance is unsupported', async () => {
    localStorage.setItem('preferences-appearance-invalid-test', JSON.stringify({
      state: { appearance: 'neon' },
      version: 3,
    }))

    const store = createPreferencesStore('preferences-appearance-invalid-test', localStorage)
    await store.persist.rehydrate()

    expect(store.getState()).toMatchObject({ appearance: 'light' })
  })

  it('keeps live actions when persisted state contains hostile action fields', async () => {
    localStorage.setItem('preferences-corrupt-actions-test', JSON.stringify({
      state: { appearance: 'coquette', setAppearance: null, dismissInstallPrompt: 'broken' },
      version: 3,
    }))

    const store = createPreferencesStore('preferences-corrupt-actions-test', localStorage)
    await store.persist.rehydrate()
    store.getState().setAppearance('dark')

    expect(store.getState().appearance).toBe('dark')
    expect(store.getState().dismissInstallPrompt).toBeTypeOf('function')
  })

  it('updates and persists the selected appearance', async () => {
    const store = createPreferencesStore('preferences-appearance-update-test', localStorage)
    store.getState().setAppearance('dark')

    expect(store.getState()).toMatchObject({ appearance: 'dark' })
    expect(JSON.parse(localStorage.getItem('preferences-appearance-update-test') ?? '{}')).toMatchObject({
      state: { appearance: 'dark' },
      version: 3,
    })
  })

  it('keeps the in-memory appearance when browser storage is unavailable', () => {
    const blockedStorage = {
      getItem: () => { throw new Error('blocked') },
      setItem: () => { throw new Error('blocked') },
      removeItem: () => { throw new Error('blocked') },
    }

    expect(() => {
      const store = createPreferencesStore('preferences-blocked-test', blockedStorage)
      store.getState().setAppearance('dark')
      expect(store.getState().appearance).toBe('dark')
    }).not.toThrow()
  })
})
