export type AudioCue =
  | 'correct' | 'pass' | 'yes' | 'no' | 'maybe' | 'foul' | 'tick'
  | 'bomb-accept' | 'bomb-category-change' | 'explode'
  | 'round-start' | 'handoff' | 'discussion-start'
  | 'voting-start' | 'vote-locked' | 'round-result'
  | 'roulette-start' | 'roulette-tick' | 'roulette-winner'

interface AudioParamLike {
  setValueAtTime(value: number, time: number): void
  exponentialRampToValueAtTime(value: number, time: number): void
}

interface OscillatorLike {
  type: string
  frequency: AudioParamLike
  onended?: (() => void) | null
  connect(node: unknown): void
  start(time: number): void
  stop(time: number): void
}

interface GainLike {
  gain: AudioParamLike
  connect(node: unknown): void
}

export interface AudioContextLike {
  state: string
  currentTime: number
  destination: unknown
  resume(): Promise<void>
  close(): Promise<void>
  createOscillator(): OscillatorLike
  createGain(): GainLike
}

export interface AudioSynth {
  unlock(): Promise<boolean>
  play(cue: AudioCue): boolean
  playCountdown(second: number): boolean
  resetCountdown(): void
  setEnabled(enabled: boolean): void
  dispose(): Promise<void>
}

interface CueStep {
  offset: number
  frequency: number
  duration: number
  type: string
  peakGain?: number
}

const cueConfig: Record<AudioCue, CueStep[]> = {
  correct: [{ offset: 0, frequency: 880, duration: 0.12, type: 'sine' }],
  pass: [{ offset: 0, frequency: 180, duration: 0.18, type: 'sawtooth' }],
  yes: [{ offset: 0, frequency: 720, duration: 0.1, type: 'sine' }],
  no: [{ offset: 0, frequency: 220, duration: 0.14, type: 'square' }],
  maybe: [{ offset: 0, frequency: 480, duration: 0.13, type: 'triangle' }],
  foul: [{ offset: 0, frequency: 130, duration: 0.22, type: 'square' }],
  tick: [{ offset: 0, frequency: 1_050, duration: 0.04, type: 'sine', peakGain: 0.1 }],
  'bomb-accept': [{ offset: 0, frequency: 620, duration: 0.08, type: 'triangle' }],
  'bomb-category-change': [
    { offset: 0, frequency: 510, duration: 0.07, type: 'triangle', peakGain: 0.1 },
    { offset: 0.065, frequency: 790, duration: 0.13, type: 'sine', peakGain: 0.13 },
  ],
  explode: [{ offset: 0, frequency: 95, duration: 0.42, type: 'sawtooth' }],
  'round-start': [
    { offset: 0, frequency: 330, duration: 0.1, type: 'triangle' },
    { offset: 0.11, frequency: 495, duration: 0.15, type: 'triangle' },
  ],
  handoff: [{ offset: 0, frequency: 420, duration: 0.08, type: 'sine', peakGain: 0.1 }],
  'discussion-start': [
    { offset: 0, frequency: 370, duration: 0.1, type: 'triangle' },
    { offset: 0.1, frequency: 555, duration: 0.14, type: 'triangle' },
  ],
  'voting-start': [
    { offset: 0, frequency: 260, duration: 0.1, type: 'square', peakGain: 0.1 },
    { offset: 0.12, frequency: 260, duration: 0.1, type: 'square', peakGain: 0.1 },
  ],
  'vote-locked': [{ offset: 0, frequency: 610, duration: 0.09, type: 'triangle' }],
  'round-result': [
    { offset: 0, frequency: 220, duration: 0.16, type: 'sawtooth', peakGain: 0.11 },
    { offset: 0.13, frequency: 440, duration: 0.22, type: 'triangle' },
  ],
  'roulette-start': [{ offset: 0, frequency: 300, duration: 0.09, type: 'triangle' }],
  'roulette-tick': [{ offset: 0, frequency: 760, duration: 0.025, type: 'square', peakGain: 0.08 }],
  'roulette-winner': [
    { offset: 0, frequency: 523, duration: 0.12, type: 'sine' },
    { offset: 0.12, frequency: 659, duration: 0.12, type: 'sine' },
    { offset: 0.24, frequency: 784, duration: 0.2, type: 'sine' },
  ],
}

function defaultContextFactory(): AudioContextLike {
  const Constructor = window.AudioContext
  return new Constructor() as unknown as AudioContextLike
}

export function createAudioSynth(
  contextFactory: () => AudioContextLike = defaultContextFactory,
): AudioSynth {
  let context: AudioContextLike | null = null
  let enabled = true
  let lastCountdownSecond: number | null = null
  const activeOscillators = new Set<OscillatorLike>()

  const stopActiveOscillators = (at: number) => {
    for (const oscillator of activeOscillators) {
      try { oscillator.stop(at) } catch { /* already stopped */ }
    }
    activeOscillators.clear()
  }

  const closeContext = async (target: AudioContextLike) => {
    if (target.state === 'closed') return
    try { await target.close() } catch { /* best-effort cleanup */ }
  }

  return {
    async unlock() {
      if (!enabled) return false
      let target: AudioContextLike | null = context
      try {
        if (!target) {
          target = contextFactory()
          context = target
        }
        if (target.state !== 'running') await target.resume()
        if (context !== target) {
          await closeContext(target)
          return false
        }
        return enabled && target.state === 'running'
      } catch {
        if (target) {
          if (context === target) context = null
          await closeContext(target)
        }
        return false
      }
    },
    play(cue) {
      if (!enabled || !context || context.state !== 'running') return false
      try {
        const baseTime = context.currentTime
        for (const step of cueConfig[cue]) {
          const oscillator = context.createOscillator()
          const gain = context.createGain()
          const start = baseTime + step.offset
          oscillator.type = step.type
          oscillator.frequency.setValueAtTime(step.frequency, start)
          gain.gain.setValueAtTime(0.0001, start)
          gain.gain.exponentialRampToValueAtTime(step.peakGain ?? 0.14, start + Math.min(0.01, step.duration / 2))
          gain.gain.exponentialRampToValueAtTime(0.0001, start + step.duration)
          oscillator.connect(gain)
          gain.connect(context.destination)
          activeOscillators.add(oscillator)
          oscillator.onended = () => { activeOscillators.delete(oscillator) }
          oscillator.start(start)
          oscillator.stop(start + step.duration)
        }
        return true
      } catch {
        return false
      }
    },
    playCountdown(second) {
      if (second < 1 || second > 10 || second === lastCountdownSecond) return false
      lastCountdownSecond = second
      return this.play('tick')
    },
    resetCountdown() {
      lastCountdownSecond = null
    },
    setEnabled(nextEnabled) {
      enabled = nextEnabled
      if (!enabled) {
        lastCountdownSecond = null
        stopActiveOscillators(context?.currentTime ?? 0)
      }
    },
    async dispose() {
      const current = context
      stopActiveOscillators(current?.currentTime ?? 0)
      context = null
      lastCountdownSecond = null
      if (current) await closeContext(current)
    },
  }
}
