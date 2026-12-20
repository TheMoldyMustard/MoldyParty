import { useEffect, useState, type ReactNode } from 'react'

export interface HydratableStore {
  persist: {
    hasHydrated: () => boolean
    onFinishHydration: (listener: () => void) => () => void
    rehydrate: () => Promise<unknown> | unknown
  }
}

interface PersistHydrationGateProps {
  children: ReactNode
  stores: HydratableStore[]
}

export default function PersistHydrationGate({ children, stores }: PersistHydrationGateProps) {
  const [hydrated, setHydrated] = useState(() => stores.every((store) => store.persist.hasHydrated()))

  useEffect(() => {
    const update = () => setHydrated(stores.every((store) => store.persist.hasHydrated()))
    const unsubscribe = stores.map((store) => store.persist.onFinishHydration(update))
    update()
    void Promise.allSettled(stores.map((store) => store.persist.rehydrate())).then(() => setHydrated(true))
    return () => unsubscribe.forEach((stop) => stop())
  }, [stores])

  if (!hydrated) return <main className="screen screen--centered"><p role="status">Loading MoldyParty…</p></main>
  return children
}
