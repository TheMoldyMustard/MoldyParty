import { useEffect, useState } from 'react'
import { preferencesStore } from '../../store/preferencesStore'
import { createAudioSynth, type AudioSynth } from '../audio/audioSynth'

export interface ImpostorAudioController {
  startRound(): Promise<void>
  handoff(): Promise<void>
  discussionStarted(): Promise<void>
  tickDiscussion(second: number): void
  votingStarted(): Promise<void>
  voteLocked(): Promise<void>
  roundResult(): Promise<void>
  setEnabled(enabled: boolean): void
  resetRound(): void
  stop(): Promise<void>
}

export function createImpostorAudioController(
  audio: AudioSynth,
  getEnabled: () => boolean,
): ImpostorAudioController {
  const playFromGesture = async (cue: Parameters<AudioSynth['play']>[0]) => {
    const enabled = getEnabled()
    audio.setEnabled(enabled)
    if (!enabled || !await audio.unlock()) return
    const stillEnabled = getEnabled()
    audio.setEnabled(stillEnabled)
    if (stillEnabled) audio.play(cue)
  }

  return {
    async startRound() {
      const enabled = getEnabled()
      audio.setEnabled(enabled)
      audio.resetCountdown()
      if (enabled) await playFromGesture('round-start')
    },
    handoff() { return playFromGesture('handoff') },
    discussionStarted() { return playFromGesture('discussion-start') },
    tickDiscussion(second) {
      audio.setEnabled(getEnabled())
      audio.playCountdown(second)
    },
    votingStarted() { return playFromGesture('voting-start') },
    voteLocked() { return playFromGesture('vote-locked') },
    roundResult() { return playFromGesture('round-result') },
    setEnabled(enabled) { audio.setEnabled(enabled) },
    resetRound() { audio.resetCountdown() },
    async stop() { await audio.dispose() },
  }
}

export function useImpostorAudio(): ImpostorAudioController {
  const [controller] = useState(() => createImpostorAudioController(
    createAudioSynth(),
    () => preferencesStore.getState().soundEnabled,
  ))
  useEffect(() => () => { void controller.stop() }, [controller])
  return controller
}
