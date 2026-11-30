import { describe, expect, it } from 'vitest'
import type { AudioCue, AudioSynth } from '../audio/audioSynth'
import { createRouletteAudioController } from './useRouletteAudio'

function recordingAudio() {
  const played: AudioCue[] = []
  let enabled = true
  let unlocks = 0
  let disposals = 0
  const audio: AudioSynth = {
    async unlock() { unlocks += 1; return true },
    play(cue) { if (enabled) played.push(cue); return enabled },
    playCountdown() { return false },
    resetCountdown() {},
    setEnabled(next) { enabled = next },
    async dispose() { disposals += 1 },
  }
  return { audio, played, get unlocks() { return unlocks }, get disposals() { return disposals } }
}

function fakeScheduler() {
  let nextId = 1
  const pending = new Map<number, { callback: () => void; delay: number }>()
  return {
    setTimeout(callback: () => void, delay: number) {
      const id = nextId++
      pending.set(id, { callback, delay })
      return id
    },
    clearTimeout(id: number) { pending.delete(id) },
    delays() { return [...pending.values()].map(({ delay }) => delay).sort((a, b) => a - b) },
    runAll() {
      for (const [id, task] of [...pending.entries()].sort((a, b) => a[1].delay - b[1].delay)) {
        pending.delete(id)
        task.callback()
      }
    },
    get size() { return pending.size },
  }
}

function deferredAudio() {
  const played: AudioCue[] = []
  let enabled = true
  let unlocked = false
  let resolveUnlock!: (value: boolean) => void
  const audio: AudioSynth = {
    unlock: () => new Promise<boolean>((resolve) => {
      resolveUnlock = (value) => { unlocked = value; resolve(value) }
    }),
    play(cue) { if (enabled && unlocked) played.push(cue); return enabled && unlocked },
    playCountdown() { return false },
    resetCountdown() {},
    setEnabled(next) { enabled = next },
    async dispose() {},
  }
  return { audio, played, resolveUnlock(value: boolean) { resolveUnlock(value) } }
}

describe('Roulette audio controller', () => {
  it('unlocks on spin and schedules a bounded decelerating tick train', async () => {
    const recording = recordingAudio()
    const scheduler = fakeScheduler()
    const controller = createRouletteAudioController(recording.audio, () => true, scheduler)

    await controller.startSpin(3_500, false)

    expect(recording.unlocks).toBe(1)
    expect(recording.played).toEqual(['roulette-start'])
    expect(scheduler.size).toBeGreaterThanOrEqual(10)
    expect(scheduler.size).toBeLessThanOrEqual(14)
    const delays = scheduler.delays()
    const gaps = delays.map((delay, index) => delay - (delays[index - 1] ?? 0))
    expect(gaps.every((gap, index) => index === 0 || gap >= gaps[index - 1])).toBe(true)

    scheduler.runAll()
    expect(recording.played.filter((cue) => cue === 'roulette-tick')).toHaveLength(delays.length)
    controller.finishSpin()
    expect(recording.played.at(-1)).toBe('roulette-winner')
  })

  it('cancels pending ticks and omits them for reduced motion or disabled sound', async () => {
    const recording = recordingAudio()
    const scheduler = fakeScheduler()
    let enabled = true
    const controller = createRouletteAudioController(recording.audio, () => enabled, scheduler)

    await controller.startSpin(3_500, false)
    expect(scheduler.size).toBeGreaterThan(0)
    controller.cancel()
    expect(scheduler.size).toBe(0)

    await controller.startSpin(0, true)
    expect(scheduler.size).toBe(0)

    enabled = false
    await controller.startSpin(3_500, false)
    expect(scheduler.size).toBe(0)
    await controller.stop()
    expect(recording.disposals).toBe(1)
  })

  it('plays the reduced-motion winner after a pending first unlock resolves', async () => {
    const recording = deferredAudio()
    const scheduler = fakeScheduler()
    const controller = createRouletteAudioController(recording.audio, () => true, scheduler)

    const starting = controller.startSpin(0, true)
    controller.finishSpin()
    recording.resolveUnlock(true)
    await starting

    expect(recording.played).toEqual(['roulette-winner'])
  })

  it('does not play a start cue when sound is muted during pending unlock', async () => {
    const recording = deferredAudio()
    const scheduler = fakeScheduler()
    let enabled = true
    const controller = createRouletteAudioController(recording.audio, () => enabled, scheduler)

    const starting = controller.startSpin(3_500, false)
    enabled = false
    recording.resolveUnlock(true)
    await starting

    expect(recording.played).toEqual([])
    expect(scheduler.size).toBe(0)
  })
})
