import { afterEach, describe, expect, it } from 'vitest'
import type { StateStorage } from 'zustand/middleware'
import * as appearance from './appearance'
import type { AppearanceMode } from './appearance'

type AppearanceApi = typeof appearance & {
  readStoredAppearance?: (storage: StateStorage, storageName?: string) => AppearanceMode
  applyAppearanceToDocument?: (mode: AppearanceMode, target?: Document) => void
  startAppearanceSync?: (
    source: { subscribe: (listener: (state: { appearance: AppearanceMode }) => void) => () => void },
    storage: StateStorage,
    target?: Document,
    storageName?: string,
  ) => () => void
}

const api = appearance as AppearanceApi

describe('appearance document integration', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-theme')
    document.documentElement.style.removeProperty('color-scheme')
    document.querySelector('meta[name="theme-color"]')?.remove()
    localStorage.clear()
  })

  it('reads a whitelisted appearance from the persisted preferences envelope', () => {
    localStorage.setItem('appearance-read-test', JSON.stringify({
      state: { appearance: 'coquette' },
      version: 3,
    }))

    expect(api.readStoredAppearance).toBeTypeOf('function')
    expect(api.readStoredAppearance!(localStorage, 'appearance-read-test')).toBe('coquette')
  })

  it('falls back to light for missing, malformed, unsupported, or inaccessible storage', () => {
    const throwingStorage: StateStorage = {
      getItem: () => { throw new Error('blocked') },
      setItem: () => undefined,
      removeItem: () => undefined,
    }

    expect(api.readStoredAppearance).toBeTypeOf('function')
    expect(api.readStoredAppearance!(localStorage, 'missing')).toBe('light')
    localStorage.setItem('malformed', '{')
    expect(api.readStoredAppearance!(localStorage, 'malformed')).toBe('light')
    localStorage.setItem('unsupported', JSON.stringify({ state: { appearance: 'neon' }, version: 3 }))
    expect(api.readStoredAppearance!(localStorage, 'unsupported')).toBe('light')
    expect(api.readStoredAppearance!(throwingStorage, 'blocked')).toBe('light')
  })

  it.each([
    ['light', 'light', '#efbd18'],
    ['coquette', 'light', '#d7659b'],
    ['dark', 'dark', '#211827'],
  ] as const)('applies %s to the document and browser theme color', (mode, colorScheme, themeColor) => {
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.append(meta)

    expect(api.applyAppearanceToDocument).toBeTypeOf('function')
    api.applyAppearanceToDocument!(mode, document)

    expect(document.documentElement).toHaveAttribute('data-theme', mode)
    expect(document.documentElement.style.colorScheme).toBe(colorScheme)
    expect(meta).toHaveAttribute('content', themeColor)
  })

  it('applies persisted appearance before subscribing to live preference changes', () => {
    localStorage.setItem('appearance-sync-test', JSON.stringify({
      state: { appearance: 'coquette' },
      version: 3,
    }))
    let listener: ((state: { appearance: AppearanceMode }) => void) | undefined
    let stopped = false
    const source = {
      subscribe: (next: (state: { appearance: AppearanceMode }) => void) => {
        listener = next
        return () => { stopped = true }
      },
    }

    expect(api.startAppearanceSync).toBeTypeOf('function')
    const stop = api.startAppearanceSync!(source, localStorage, document, 'appearance-sync-test')
    expect(document.documentElement).toHaveAttribute('data-theme', 'coquette')

    listener?.({ appearance: 'dark' })
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')

    stop()
    expect(stopped).toBe(true)
  })
})
