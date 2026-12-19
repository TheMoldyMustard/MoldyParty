import { act, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import PersistHydrationGate, { type HydratableStore } from './PersistHydrationGate'

function controllableStore(initiallyHydrated: boolean) {
  let hydrated = initiallyHydrated
  const listeners = new Set<() => void>()
  const store: HydratableStore = {
    persist: {
      hasHydrated: () => hydrated,
      onFinishHydration: (listener) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      rehydrate: () => Promise.resolve(),
    },
  }
  return {
    store,
    finishHydration() {
      hydrated = true
      listeners.forEach((listener) => listener())
    },
  }
}

describe('PersistHydrationGate', () => {
  it('waits until every routing store has hydrated', () => {
    const ready = controllableStore(true)
    const delayed = controllableStore(false)

    render(<PersistHydrationGate stores={[ready.store, delayed.store]}><h1>Recovered game</h1></PersistHydrationGate>)

    expect(screen.getByRole('status')).toHaveTextContent('Loading MoldyParty')
    expect(screen.queryByRole('heading', { name: 'Recovered game' })).not.toBeInTheDocument()

    act(() => delayed.finishHydration())

    expect(screen.getByRole('heading', { name: 'Recovered game' })).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
