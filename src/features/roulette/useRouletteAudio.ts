import { useEffect, useRef, useState } from 'react'
import { usePreferencesStore } from '../../store/preferencesStore'
import { createAudioSynth, type AudioSynth } from '../audio/audioSynth'

export interface RouletteScheduler {
  setTimeout(callback: () => void, delay: number): number
  clearTimeout(id: number): void
}

export interface RouletteAudioController {
  startSpin(durationMs: number, reducedMotion: boolean): Promise<void>
  finishSpin(): void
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

  const cancel = () => {
    generation += 1
    for (const timer of timers) scheduler.clearTimeout(timer)
    timers.clear()
  }

  return {
    async startSpin(durationMs, reducedMotion) {
      cancel()
      const token = generation
      const enabled = getEnabled()
      audio.setEnabled(enabled)
      if (!enabled) return
      if (!await audio.unlock() || generation !== token) return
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
      cancel()
      audio.setEnabled(getEnabled())
      audio.play('roulette-winner')
    },
    cancel,
    async stop() {
      cancel()
      await audio.dispose()
    },
  }
}

export function useRouletteAudio(): RouletteAudioController {
  const soundEnabled = usePreferencesStore((state) => state.soundEnabled)
  const enabledRef = useRef(soundEnabled)
  enabledRef.current = soundEnabled
  const [controller] = useState(() => createRouletteAudioController(createAudioSynth(), () => enabledRef.current))
  useEffect(() => () => { void controller.stop() }, [controller])
  return controller
}
