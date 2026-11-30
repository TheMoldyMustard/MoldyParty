import { describe, expect, it } from 'vitest'
import type { AudioCue, AudioSynth } from '../audio/audioSynth'
import { createImpostorAudioController } from './useImpostorAudio'

function recordingAudio() {
  const played: AudioCue[] = []
  const countdowns: number[] = []
  let unlocks = 0
  let resets = 0
  let disposals = 0
  let enabled = true
  let unlocked = false
  const audio: AudioSynth = {
    async unlock() { unlocks += 1; unlocked = true; return true },
    play(cue) { if (enabled && unlocked) played.push(cue); return enabled && unlocked },
    playCountdown(second) { if (enabled && unlocked) countdowns.push(second); return enabled && unlocked },
    resetCountdown() { resets += 1 },
    setEnabled(next) { enabled = next },
    async dispose() { disposals += 1 },
  }
  return { audio, played, countdowns, get unlocks() { return unlocks }, get resets() { return resets }, get disposals() { return disposals } }
}

describe('Impostor audio controller', () => {
  it('unlocks on round start and maps only generic semantic cues', async () => {
    const recording = recordingAudio()
    const controller = createImpostorAudioController(recording.audio, () => true)

    await controller.startRound()
    await controller.handoff()
    await controller.discussionStarted()
    await controller.votingStarted()
    await controller.voteLocked()
    await controller.roundResult()

    expect(recording.unlocks).toBe(6)
    expect(recording.resets).toBe(1)
    expect(recording.played).toEqual([
      'round-start',
      'handoff',
      'discussion-start',
      'voting-start',
      'vote-locked',
      'round-result',
    ])
  })

  it('follows the live global preference and keeps countdown lifecycle bounded', async () => {
    const recording = recordingAudio()
    let enabled = false
    const controller = createImpostorAudioController(recording.audio, () => enabled)

    await controller.startRound()
    controller.tickDiscussion(10)
    expect(recording.unlocks).toBe(0)
    expect(recording.countdowns).toEqual([])

    enabled = true
    await controller.startRound()
    controller.tickDiscussion(10)
    controller.resetRound()
    await controller.stop()

    expect(recording.unlocks).toBe(1)
    expect(recording.countdowns).toEqual([10])
    expect(recording.resets).toBe(3)
    expect(recording.disposals).toBe(1)
  })

  it('unlocks from the next accepted action after a recovered round', async () => {
    const recording = recordingAudio()
    const controller = createImpostorAudioController(recording.audio, () => true)

    await controller.handoff()

    expect(recording.unlocks).toBe(1)
    expect(recording.played).toEqual(['handoff'])
  })
})
