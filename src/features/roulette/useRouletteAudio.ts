import { useEffect, useState } from 'react'
import { preferencesStore } from '../../store/preferencesStore'
import { createAudioSynth, type AudioSynth } from '../audio/audioSynth'

export interface RouletteScheduler {
  setTimeout(callback: () => void, delay: number): number
  clearTimeout(id: number): void
}

export interface RouletteAudioController {
  startSpin(durationMs: number, reducedMotion: boolean): Promise<void>
  finishSpin(): void
  setEnabled(enabled: boolean): void
  cancel(): void
  stop(): Promise<void>
}

export function createRouletteAudioController(
  audio: AudioSynth,
  getEnabled: () => boolean,
  scheduler: RouletteScheduler = window,
): RouletteAudioController {
  const timers = new Set<number>()
  let generation = 0
  let activeToken: number | null = null
  let unlockedToken: number | null = null
  let finishRequestedToken: number | null = null

  const clearTimers = () => {
    for (const timer of timers) scheduler.clearTimeout(timer)
    timers.clear()
  }

  const cancel = () => {
    generation += 1
    clearTimers()
    activeToken = null
    unlockedToken = null
    finishRequestedToken = null
  }

  const playWinner = (token: number) => {
    if (activeToken !== token) return
    const enabled = getEnabled()
    audio.setEnabled(enabled)
    audio.play('roulette-winner')
    activeToken = null
    unlockedToken = null
    finishRequestedToken = null
  }

  return {
    async startSpin(durationMs, reducedMotion) {
      cancel()
      const token = generation
      activeToken = token
      const enabled = getEnabled()
      audio.setEnabled(enabled)
      if (!enabled) {
        unlockedToken = token
        return
      }
      const unlocked = await audio.unlock()
      if (generation !== token || activeToken !== token) return
      unlockedToken = token
      if (finishRequestedToken === token) {
        playWinner(token)
        return
      }
      const stillEnabled = getEnabled()
      audio.setEnabled(stillEnabled)
      if (!unlocked || !stillEnabled) return
      audio.play('roulette-start')
      if (reducedMotion || durationMs <= 0) return

      const tickCount = 12
      for (let index = 1; index <= tickCount; index += 1) {
        const progress = index / (tickCount + 1)
        const delay = Math.round(durationMs * progress ** 1.6)
        const timer = scheduler.setTimeout(() => {
          timers.delete(timer)
          if (generation !== token) return
          audio.setEnabled(getEnabled())
          audio.play('roulette-tick')
        }, delay)
        timers.add(timer)
      }
    },
    finishSpin() {
      clearTimers()
      const token = activeToken
      if (token === null) return
      if (unlockedToken !== token) {
        finishRequestedToken = token
        return
      }
      playWinner(token)
    },
    setEnabled(enabled) {
      audio.setEnabled(enabled)
      if (!enabled) clearTimers()
    },
    cancel,
    async stop() {
      cancel()
      await audio.dispose()
    },
  }
}

export function useRouletteAudio(): RouletteAudioController {
  const [controller] = useState(() => createRouletteAudioController(
    createAudioSynth(),
    () => preferencesStore.getState().soundEnabled,
  ))
  useEffect(() => () => { void controller.stop() }, [controller])
  return controller
}
