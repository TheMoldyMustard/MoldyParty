import { useEffect, useRef, useState } from 'react'
import { usePreferencesStore } from '../../store/preferencesStore'
import { createAudioSynth, type AudioSynth } from '../audio/audioSynth'

export interface ImpostorAudioController {
  startRound(): Promise<void>
  handoff(): void
  discussionStarted(): void
  tickDiscussion(second: number): void
  votingStarted(): void
  voteLocked(): void
  roundResult(): void
  resetRound(): void
  stop(): Promise<void>
}

export function createImpostorAudioController(
  audio: AudioSynth,
  getEnabled: () => boolean,
): ImpostorAudioController {
  const play = (cue: Parameters<AudioSynth['play']>[0]) => {
    audio.setEnabled(getEnabled())
    audio.play(cue)
  }

  return {
    async startRound() {
      const enabled = getEnabled()
      audio.setEnabled(enabled)
      audio.resetCountdown()
      if (!enabled) return
      if (await audio.unlock()) audio.play('round-start')
    },
    handoff() { play('handoff') },
    discussionStarted() { play('discussion-start') },
    tickDiscussion(second) {
      audio.setEnabled(getEnabled())
      audio.playCountdown(second)
    },
    votingStarted() { play('voting-start') },
    voteLocked() { play('vote-locked') },
    roundResult() { play('round-result') },
    resetRound() { audio.resetCountdown() },
    async stop() { await audio.dispose() },
  }
}

export function useImpostorAudio(): ImpostorAudioController {
  const soundEnabled = usePreferencesStore((state) => state.soundEnabled)
  const enabledRef = useRef(soundEnabled)
  enabledRef.current = soundEnabled
  const [controller] = useState(() => createImpostorAudioController(createAudioSynth(), () => enabledRef.current))
  useEffect(() => () => { void controller.stop() }, [controller])
  return controller
}
