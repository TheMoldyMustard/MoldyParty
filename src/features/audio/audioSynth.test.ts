import { describe, expect, it, vi } from 'vitest'
import { createAudioSynth } from './audioSynth'

function fakeAudioContext() {
  const starts: number[] = []
  const stops: number[] = []
  const frequencies: number[] = []
  const parameter = () => ({
    setValueAtTime: vi.fn((value: number) => { frequencies.push(value) }),
    exponentialRampToValueAtTime: vi.fn(),
  })
  const context = {
    state: 'suspended',
    currentTime: 1,
    destination: {},
    resume: vi.fn(async () => { context.state = 'running' }),
    close: vi.fn(async () => { context.state = 'closed' }),
    createOscillator: vi.fn(() => ({
      type: 'sine',
      frequency: parameter(),
      connect: vi.fn(),
      start: vi.fn((time: number) => { starts.push(time) }),
      stop: vi.fn((time: number) => { stops.push(time) }),
    })),
    createGain: vi.fn(() => ({ gain: parameter(), connect: vi.fn() })),
  }
  return { context, frequencies, starts, stops }
}

describe('shared audio synth', () => {
  it('unlocks from a gesture and schedules finite multi-step game cues', async () => {
    const fake = fakeAudioContext()
    const synth = createAudioSynth(() => fake.context)

    expect(synth.play('round-start')).toBe(false)
    expect(await synth.unlock()).toBe(true)
    expect(synth.play('round-start')).toBe(true)
    expect(synth.play('roulette-winner')).toBe(true)

    expect(fake.context.resume).toHaveBeenCalledTimes(1)
    expect(fake.starts.length).toBeGreaterThanOrEqual(4)
    expect(fake.stops).toHaveLength(fake.starts.length)
    expect(new Set(fake.frequencies).size).toBeGreaterThan(2)
  })

  it('can reset countdown de-duplication between rounds', async () => {
    const fake = fakeAudioContext()
    const synth = createAudioSynth(() => fake.context)
    await synth.unlock()

    expect(synth.playCountdown(10)).toBe(true)
    expect(synth.playCountdown(10)).toBe(false)
    synth.resetCountdown()
    expect(synth.playCountdown(10)).toBe(true)
  })

  it('keeps unsupported, disabled, and disposed audio non-blocking', async () => {
    const unsupported = createAudioSynth(() => { throw new Error('unsupported') })
    expect(await unsupported.unlock()).toBe(false)
    expect(unsupported.play('correct')).toBe(false)

    const fake = fakeAudioContext()
    const synth = createAudioSynth(() => fake.context)
    await synth.unlock()
    synth.setEnabled(false)
    expect(synth.play('correct')).toBe(false)
    await synth.dispose()
    await synth.dispose()
    expect(fake.context.close).toHaveBeenCalledTimes(1)
  })

  it('stops already-scheduled cue steps when sound is disabled', async () => {
    const fake = fakeAudioContext()
    const synth = createAudioSynth(() => fake.context)
    await synth.unlock()
    synth.play('roulette-winner')
    const naturallyScheduledStops = fake.stops.length

    synth.setEnabled(false)

    expect(fake.stops.length).toBeGreaterThan(naturallyScheduledStops)
    expect(synth.play('roulette-tick')).toBe(false)
  })

  it('does not let a stale resume failure clear or leak a replacement context', async () => {
    const first = fakeAudioContext()
    const second = fakeAudioContext()
    second.context.state = 'running'
    let rejectFirst!: (reason?: unknown) => void
    first.context.resume = vi.fn(() => new Promise<void>((_resolve, reject) => { rejectFirst = reject }))
    const contexts = [first.context, second.context]
    const synth = createAudioSynth(() => contexts.shift()!)

    const staleUnlock = synth.unlock()
    await synth.dispose()
    expect(await synth.unlock()).toBe(true)
    rejectFirst(new Error('stale resume failed'))

    expect(await staleUnlock).toBe(false)
    expect(synth.play('correct')).toBe(true)
    expect(first.context.close).toHaveBeenCalledTimes(1)
    await synth.dispose()
    expect(second.context.close).toHaveBeenCalledTimes(1)
  })
})
