import type { StateStorage } from 'zustand/middleware'

const memory = new Map<string, string>()

function browserStorage(): Storage | undefined {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

export const safeBrowserStorage = {
  getItem: (name) => {
    try {
      return browserStorage()?.getItem(name) ?? memory.get(name) ?? null
    } catch {
      return memory.get(name) ?? null
    }
  },
  setItem: (name, value) => {
    memory.set(name, value)
    try {
      browserStorage()?.setItem(name, value)
    } catch {
      // The in-memory copy keeps the current session usable.
    }
  },
  removeItem: (name) => {
    memory.delete(name)
    try {
      browserStorage()?.removeItem(name)
    } catch {
      // The browser denied storage; the in-memory state is already clear.
    }
  },
} satisfies StateStorage
