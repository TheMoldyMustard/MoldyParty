import { useEffect, useRef, useState } from 'react'
import { categoryBombStore, useCategoryBombStore } from '../../store/categoryBombStore'
import CategoryBombActiveScreen from './CategoryBombActiveScreen'
import CategoryBombCountdownScreen from './CategoryBombCountdownScreen'
import CategoryBombExplosionScreen from './CategoryBombExplosionScreen'
import CategoryBombPlacementScreen from './CategoryBombPlacementScreen'
import CategoryBombReadyScreen from './CategoryBombReadyScreen'
import { useCategoryBombDevices, type CategoryBombDeviceController } from './useCategoryBombDevices'

interface CategoryBombGameProps {
  onExit: () => void
  onSetup: () => void
  deviceController?: CategoryBombDeviceController
}

export default function CategoryBombGame({ onExit, onSetup, deviceController }: CategoryBombGameProps) {
  const round = useCategoryBombStore((state) => state.round)
  const defaultDevices = useCategoryBombDevices()
  const devices = deviceController ?? defaultDevices
  const [countdown, setCountdown] = useState<number | null>(null)
  const [revealingCategory, setRevealingCategory] = useState(false)
  const announcedExplosionId = useRef<string | null>(null)
  const previousPhase = useRef(round?.phase)

  useEffect(() => {
    const explosionKey = round ? `${round.id}:${round.actionToken}` : null
    if (round?.phase === 'EXPLODED' && announcedExplosionId.current !== explosionKey) {
      announcedExplosionId.current = explosionKey
      devices.playExplosion()
    }
    if (round?.phase === 'ACTIVE' && previousPhase.current !== 'ACTIVE') void devices.start()
    previousPhase.current = round?.phase
  }, [devices, round])

  useEffect(() => {
    if (countdown === null) return
    const timeout = window.setTimeout(() => {
      if (countdown === 1) {
        setCountdown(null)
        categoryBombStore.getState().arm()
        return
      }
      const next = countdown - 1
      devices.playCountdown(next)
      setCountdown(next)
    }, 1_000)
    return () => window.clearTimeout(timeout)
  }, [countdown, devices])

  if (!round) return null
  const beginCountdown = async () => {
    if (revealingCategory || countdown !== null) return
    setRevealingCategory(true)
    await devices.start()
    setCountdown(3)
    setRevealingCategory(false)
    devices.playCountdown(3)
  }
  if (revealingCategory || countdown !== null) return <CategoryBombCountdownScreen round={round} countdown={countdown} />
  const arm = () => { void beginCountdown() }
  if (round.phase === 'PLACEMENT') return <CategoryBombPlacementScreen round={round} onBack={onSetup} onArm={arm} />
  if (round.phase === 'READY') return <CategoryBombReadyScreen round={round} onBack={onSetup} onArm={arm} />
  if (round.phase === 'ACTIVE') return <CategoryBombActiveScreen round={round} devices={devices} onExit={() => {
    categoryBombStore.getState().abortRound()
    onExit()
  }} />
  return <CategoryBombExplosionScreen
    round={round}
    onExit={onExit}
    onReplay={() => {
      categoryBombStore.getState().replay()
      categoryBombStore.getState().returnToPreRound()
      void beginCountdown()
    }}
    onReviewRules={onSetup}
  />
}
