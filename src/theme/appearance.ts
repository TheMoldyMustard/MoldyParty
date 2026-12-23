import type { StateStorage } from 'zustand/middleware'

export const appearanceModes = ['light', 'coquette', 'dark'] as const

export type AppearanceMode = typeof appearanceModes[number]

export const DEFAULT_APPEARANCE: AppearanceMode = 'light'

export const APPEARANCE_THEME_COLORS: Record<AppearanceMode, string> = {
  light: '#efbd18',
  coquette: '#e02748',
  dark: '#211b19',
}

export function isAppearanceMode(value: unknown): value is AppearanceMode {
  return typeof value === 'string' && appearanceModes.includes(value as AppearanceMode)
}

export function normalizeAppearance(value: unknown): AppearanceMode {
  return isAppearanceMode(value) ? value : DEFAULT_APPEARANCE
}

export function readStoredAppearance(
  storage: StateStorage,
  storageName = 'moldyparty-preferences',
): AppearanceMode {
  try {
    const stored = storage.getItem(storageName)
    if (typeof stored !== 'string') return DEFAULT_APPEARANCE
    const parsed = JSON.parse(stored) as { state?: { appearance?: unknown } }
    return normalizeAppearance(parsed?.state?.appearance)
  } catch {
    return DEFAULT_APPEARANCE
  }
}

export function applyAppearanceToDocument(mode: AppearanceMode, target = document): void {
  const appearance = normalizeAppearance(mode)
  target.documentElement.dataset.theme = appearance
  target.documentElement.style.colorScheme = appearance === 'dark' ? 'dark' : 'light'
  target.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    ?.setAttribute('content', APPEARANCE_THEME_COLORS[appearance])
}

interface AppearanceStateSource {
  subscribe: (listener: (state: { appearance: AppearanceMode }) => void) => () => void
}

export function startAppearanceSync(
  source: AppearanceStateSource,
  storage: StateStorage,
  target = document,
  storageName = 'moldyparty-preferences',
): () => void {
  applyAppearanceToDocument(readStoredAppearance(storage, storageName), target)
  return source.subscribe((state) => applyAppearanceToDocument(state.appearance, target))
}
