# Add consistent sound effects across MoldyParty games

**Status:** Decision-ready implementation plan  
**Date:** 2026-11-30  
**Planning scope:** Repository analysis and plan only; no product code, dependency, asset, configuration, or git-history changes are authorized by this document.

## 1. Decision summary and feature brief

MoldyParty should extend its existing generated Web Audio feedback so every playable activity has useful sound effects. Forehead Charades and Category Bomb already synthesize cues and share a persisted global `soundEnabled` preference; Impostor and Name Roulette are the current gaps. The recommended design moves the reusable synthesizer out of the Charades feature, expands its typed cue catalog, and gives Impostor and Roulette small feature-owned audio controllers that trigger sounds only from accepted user actions.

The feature is sound effects, not background music. It adds no media files, runtime dependency, network request, microphone use, or game-state persistence. Visual text and animation remain authoritative, and every audio failure remains silent and non-blocking.

Recommended cue set:

| Game | New or retained semantic cues |
|---|---|
| Impostor | round start; neutral handoff; discussion start; final-ten-second discussion ticks; voting start; accepted ballot; generic round result |
| Name Roulette | spin start; bounded decelerating wheel ticks while the wheel moves; winner flourish |
| Forehead Charades | retain correct, pass, Henyo yes/no/maybe, foul, and countdown cues |
| Category Bomb | retain accepted-answer and explosion cues |

Impostor cues must never encode a secret role, word, hint, vote choice, winner, or player identity. Audio is atmosphere and confirmation, not a private information channel.

## 2. Scope, non-goals, permissions, and assumptions

### In scope

- Move the reusable audio engine and its tests from the Charades feature to a neutral shared owner.
- Preserve all existing Charades and Category Bomb sounds and fallback behavior.
- Expand the audio engine from one oscillator step per cue to a small typed sequence where a cue benefits from a distinct flourish.
- Add a feature-owned Impostor audio controller that survives Impostor phase-screen changes, unlocks from the validated Start gesture, and exposes semantic methods rather than raw cue names to screens.
- Add a feature-owned Roulette audio controller with cancellable spin scheduling and deterministic timer injection for tests.
- Add the existing global Sound switch to Impostor setup and Roulette, and clarify in all four setups that the preference applies across games on the current device/browser profile.
- Trigger sounds only after domain/store actions have been accepted, so rejected or duplicate input stays silent.
- Add unit/component/end-to-end coverage and update README behavior documentation.
- Perform physical-device checks for mobile browser/PWA audio policies before broad release.

### Non-goals

- Background music, looping ambience, voice lines, text-to-speech, recorded effects, user-uploaded audio, per-cue selection, or volume sliders.
- A per-game sound preference or persisted audio state beyond the existing global boolean.
- Haptics for Impostor or Roulette; existing Charades and Category Bomb haptics remain unchanged.
- Sound on every navigation or button press.
- Role-specific, outcome-specific, or player-specific Impostor sounds.
- Changes to game rules, randomness, session statistics, saved-session formats, timers, pack formats, or server behavior.
- New analytics or remote error reporting.

### Permissions and privacy

- Audio output uses only `AudioContext`; the feature requests no device permission and never touches the microphone.
- No cue contains user-entered names, pack content, roles, words, votes, or session data.
- No new network request or third-party service is introduced.
- The Sound switch remains a local preference stored under the existing `moldyparty-preferences` record.

### Assumptions and explicit product calls

- **Assumption:** “add sounds to the games” means short game-event effects across all four activities, not music. This follows the established generated-audio design in `src/features/charades/audioSynth.ts` and the README statement that Charades downloads no audio files.
- **Product call:** Keep `soundEnabled` defaulted to `true` for new and existing users, matching current behavior. Users can disable it before starting any game.
- **Product call:** Keep one global preference rather than adding game-specific switches. Existing code already treats the preference as global, and a migration would add complexity without an expressed requirement.
- **Product call:** Do not play audio merely because persisted state hydrates or a phase component mounts. A restored result or active round must not unexpectedly make noise.
- **Product call:** Roulette’s tick schedule is decorative and bounded; the preselected winner and CSS rotation remain authoritative. Reduced-motion mode skips the tick train and resolves immediately as it does today.
- **Product call:** Impostor result audio is generic because one round can contain simultaneous and conflicting role outcomes.

## 3. Current-state evidence ledger

| Label | Evidence | Planning consequence |
|---|---|---|
| Confirmed | `README.md` describes four activities and explicitly says Charades uses generated Web Audio tones with no downloaded audio files; it also describes sound as a progressive enhancement for Category Bomb. | Extend the established local synthesis pattern and preserve silent fallback. |
| Confirmed | `src/store/preferencesStore.ts:5-55` defines and persists global `soundEnabled`, defaults it to `true`, exposes `setSoundEnabled`, and migrates missing values to `true` at persistence version 2. | Reuse the existing field and setter; no preference version bump or data migration is required. |
| Confirmed | `src/features/charades/audioSynth.ts:1-118` owns the typed cue union, oscillator/gain contracts, context unlock, countdown de-duplication, enable/disable behavior, and best-effort disposal. | Move this implementation to a neutral owner before adding a third and fourth consumer. |
| Confirmed | `src/features/charades/audioSynth.ts:39-49` has nine single-tone cues, including Charades cues and Category Bomb’s `bomb-accept`/`explode`. | The module’s ownership already crosses a feature boundary; a richer cue schema must preserve the existing names and behavior. |
| Confirmed | `src/features/category-bomb/useCategoryBombDevices.ts:1-58` imports the synth from Charades, reads global sound/haptic preferences, unlocks on arm, plays accepted/explosion cues, and disposes audio/wake lock on stop. | Update the import and inject or retain the same audio contract without changing wake-lock/haptic semantics. |
| Confirmed | `src/features/category-bomb/CategoryBombGame.tsx:22-43` starts devices on arm/active transition and de-duplicates explosion playback with a round/action key; `CategoryBombActiveScreen.tsx:48-51` plays acceptance only after the store advances the action token. | Preserve accepted-action gating and terminal-event de-duplication. Do not replace it with naive phase-mount playback. |
| Confirmed | `src/features/charades/useCharadesDevices.ts:59-215` owns audio alongside motion, wake lock, orientation, and vibration; it unlocks during Start Get Ready and exposes semantic feedback methods. | Refactor only the audio dependency/import boundary; do not destabilize sensor or orientation behavior. |
| Confirmed | `src/features/charades/ActiveRoundScreen.tsx:29-36,67-72,89-93` plays outcome cues only after accepted store events, ticks the final ten seconds, and isolates Henyo controls from the full-screen tap zones. | Preserve these interaction guarantees and regression tests. |
| Confirmed | `src/features/charades/CharadesSetupScreen.tsx:52-55,174-180` and `src/features/category-bomb/CategoryBombSetupScreen.tsx:41-44,135-138` expose the same persisted Sound switch. | Add matching controls to the two missing games and clarify global scope consistently. |
| Confirmed | `src/App.tsx:27,39-275` renders one active game/view at a time, but Impostor swaps among separate phase components while Roulette is one screen component. | Keep an Impostor controller above phase screens; Roulette can own its controller locally. |
| Confirmed | `src/features/game/LobbyScreen.tsx:50-146` starts an Impostor round; `RoleRevealScreen.tsx:7-107`, `DiscussionScreen.tsx:8-42`, `VotingScreen.tsx:4-43`, `OutlierGuessScreen.tsx:5-66`, and `GameOverScreen.tsx:11-81` call the store directly. | Add semantic controller props or narrow action wrappers at these user-action boundaries; avoid domain/store audio side effects. |
| Confirmed | `src/domain/game.ts:66-283` and `src/store/gameStore.ts:258-293,482-659` own pure/stateful phase transitions and persisted recovery. | Audio must remain outside domain and persistence layers. After an action, compare before/after phase or accepted state before choosing a cue. |
| Confirmed | `src/features/roulette/RouletteScreen.tsx:44-218` owns transient spin state, preselects the winner, schedules completion, cancels with a token/timer, honors reduced motion, and announces the winner through an ARIA live region. | Audio scheduling must use the same duration/reduced-motion decision, be cancellable, and never alter selection or accessibility output. |
| Confirmed | `src/styles.css:515-538` applies a decelerating CSS timing function and removes the long transition for reduced motion. | A Roulette tick train should decelerate approximately with the visual and be omitted when motion is reduced. Exact acoustic/visual synchronization is not a correctness requirement. |
| Confirmed | `src/features/charades/audioSynth.test.ts:1-58` tests unlock, distinct frequencies, countdown de-duplication, disabling, and disposal with an injected fake context. | Move and expand these tests rather than replacing injection with browser-only tests. |
| Confirmed | `e2e/game-flow.spec.ts`, `e2e/charades-flow.spec.ts`, `e2e/category-bomb.spec.ts`, `e2e/roulette.spec.ts`, and `e2e/offline.spec.ts` cover all four games and offline behavior. | Add focused smoke assertions/stubs without attempting to judge sound quality in automation. |
| Confirmed | `vite.config.ts:10-35` precaches JS/CSS/HTML/SVG/WOFF2 and contains no audio media extensions. | With generated audio, PWA cache configuration remains unchanged. |
| Confirmed | `package.json` has no audio dependency and provides Vitest, Playwright, lint, and production build commands. | No dependency change is needed; use the existing verification stack. |
| Confirmed | `git status --short` reported an unrelated modified `docs/feature-analysis/2026-11-14-forehead-charades-mobile-tilt.md` during planning. | Implementation must leave that user-owned change untouched. |
| Unverified | No physical-device or browser audio run was performed during planning. | iOS Safari/installed PWA, Android Chrome, desktop Chromium, hardware mute, and resume-after-background behavior require manual QA. |
| Unverified | The requested sound aesthetic, loudness, and whether music was intended were not supplied. | Ship a conservative synthesized SFX baseline behind the existing switch; treat music or art-directed recorded audio as a separate product decision. |

## 4. End-to-end impact and consumer map

### Ownership and data flow

```text
localStorage: moldyparty-preferences.soundEnabled
                         |
                         v
              feature setup Sound switches
                         |
                         v
         neutral audio engine (Web Audio only)
          /          /             \           \
 Charades device  Bomb device  Impostor audio  Roulette audio
   controller      controller      controller      controller
       |               |               |               |
 accepted card /  accepted pass /  accepted phase / validated spin /
 timer events     explosion events  ballot actions   scheduled finish
```

### Producer-to-consumer map

| Producer/contract | Direct consumers after the change | Required compatibility behavior |
|---|---|---|
| `PreferencesState.soundEnabled` and `setSoundEnabled` | Charades setup/controller, Category Bomb setup/controller, Impostor lobby/controller, Roulette screen/controller | Keep the same key, default, migration behavior, and global semantics. |
| Neutral `AudioCue` / `AudioSynth` | Charades device controller, Category Bomb device controller, Impostor audio controller, Roulette audio controller, shared audio tests | Preserve existing cue names and public methods or update every discovered consumer atomically. |
| `createAudioSynth(contextFactory?)` | Four feature controllers and shared tests | Continue to catch unsupported/resume/play/close failures and return `false` rather than throw. |
| Impostor store commands | Existing phase screens plus new semantic audio calls adjacent to accepted commands | Domain/store output remains unchanged; audio observes acceptance and phase changes but is not persisted. |
| Roulette `spin`/`finishSpin` lifecycle | Existing UI/ARIA state and new Roulette controller | Selection, duration, cancellation, reduced motion, focus, and announcement behavior remain authoritative and unchanged. |
| PWA application shell | All game routes | No asset manifest or service-worker media rule change. |

### Files and exact owners

| Owner | Planned responsibility |
|---|---|
| New `src/features/audio/audioSynth.ts` | Neutral cue types, synthesis steps/envelopes, context lifecycle, enable/disable, countdown de-duplication, silent fallback. |
| New `src/features/audio/audioSynth.test.ts` | Existing regression coverage plus sequence scheduling, unsupported API, and failure cleanup. |
| Remove/move `src/features/charades/audioSynth.ts` and `.test.ts` | Eliminate cross-feature ownership after all imports move. Do not leave a compatibility shim unless an undiscovered consumer requires it. |
| `src/features/charades/useCharadesDevices.ts` and tests | Import/inject neutral audio with unchanged semantic API and sensor lifecycle. |
| `src/features/category-bomb/useCategoryBombDevices.ts` and Category Bomb flow/device tests | Import/inject neutral audio and preserve arm/accept/explosion behavior. |
| New `src/features/game/useImpostorAudio.ts` and tests | Own one synth for an Impostor flow, semantic cue methods, unlock/start, countdown de-duplication/reset, and disposal. |
| `src/App.tsx` | Instantiate/pass the Impostor controller above phase switches; keep it out of other games; ensure exit/abort cleanup. |
| `src/features/game/LobbyScreen.tsx` | Show global Sound switch and unlock/play after setup validation succeeds. |
| `src/features/game/RoleRevealScreen.tsx` | Play only a neutral handoff/discussion transition after `confirmRole` is accepted; never sound the reveal gesture or role. |
| `src/features/game/DiscussionScreen.tsx` | Play final-ten-second ticks, voting transition, and respect pause/resume without duplicate same-second ticks. |
| `src/features/game/VotingScreen.tsx` | Play accepted ballot feedback and choose the generic result cue only when confirmation reaches `GAME_OVER`. |
| `src/features/game/OutlierGuessScreen.tsx` | Play generic result only after a valid guess advances to `GAME_OVER`; rejected guesses stay silent. |
| `src/features/game/GameOverScreen.tsx` | No mount-driven sound. Replay actions re-unlock/play only through intentional gestures. |
| New `src/features/roulette/useRouletteAudio.ts` and tests | Unlock/play spin, schedule/clear bounded ticks, play winner, honor global preference and reduced motion, dispose timers/context. |
| `src/features/roulette/RouletteScreen.tsx` and tests | Show Sound switch, connect validated spin/finish/cancel to the controller, preserve selection and ARIA behavior. |
| Setup/component tests, `src/App.test.tsx`, and game-flow tests | Verify switch propagation, accepted-action gating, no hydration/mount playback, and cleanup. |
| `e2e/game-flow.spec.ts`, `e2e/roulette.spec.ts`, `e2e/offline.spec.ts` | Stub/observe `AudioContext` lifecycle where stable; prove unsupported audio does not block play or offline recovery. |
| `README.md` | Describe generated sounds for Impostor/Roulette and the global Sound preference. |

No backend, API route, event job, authentication boundary, database schema, migration file, or server consumer exists for this feature.

## 5. Conflicts, invariants, risks, and design options

### Invariants to preserve

1. Every game remains fully playable with audio disabled, unavailable, suspended, rejected, or throwing.
2. Text, color/shape, animation, ARIA status, and visible timers remain the authoritative feedback channels.
3. Audio never changes random selection, rules, deadlines, phase transitions, statistics, or persisted sessions.
4. A role reveal remains private; no cue varies by role, word, hint, or outcome.
5. Restoring persisted game state never auto-plays a transition or result cue.
6. User actions that validation/store guards reject produce no success sound.
7. Existing Charades tilt/tap/orientation/wake-lock behavior and Category Bomb haptic/wake-lock behavior remain unchanged.
8. The PWA remains offline-first and adds no fetched media asset.
9. Reduced motion continues to collapse Roulette animation; audio must not recreate a long motion-like sequence in that mode.
10. Every interval, timeout, oscillator schedule, and `AudioContext` is bounded and cleaned up on exit/unmount/restart.

### Main conflicts and risks

| Conflict/risk | Required response |
|---|---|
| The shared audio engine is located under Charades while Category Bomb already consumes it. | Move it once to a neutral owner before adding more imports; update all known consumers/tests in the same phase. |
| Browser autoplay rules require audio unlock from a user gesture. | Call `unlock()` from Start secret round, Arm bomb, Start Get Ready, or Spin. Failure never delays or blocks the action. Do not depend on mount effects. |
| Immediate playback can race asynchronous `AudioContext.resume()`. | Controllers should await or chain unlock before their first cue while allowing the game action to proceed on failure; test suspended/running/rejected contexts. |
| Phase effects can replay after hydration or React remount. | Trigger cues in accepted action handlers and stable controller methods, not from `phase === ...` mount effects. Keep the existing Category Bomb de-duplication token. |
| Sound can leak Impostor secrets or imply a single winner in multi-role rounds. | Use neutral handoff and generic terminal cues only. Never branch cue choice on role, selected voter, guessed word, eliminated role, or special-role result. |
| Roulette tick timers can outlive a spin, overlap on replay, or diverge from reduced motion. | Give the controller a generation token plus a set of timeout handles; clear them on edit/import/back/new spin/unmount; omit ticks when reduced motion resolves duration to zero. |
| A richer multi-step cue schema can regress current timing and tests. | Preserve current cue names and approximate durations/levels; cover step timing and disposal using an injected fake clock/context. |
| Global switches shown within individual games may look game-specific. | Use consistent copy such as “Sound — applies to all games on this device” in all four setup locations. |
| Repeated ticks or loud waveforms can cause fatigue. | Keep master gain conservative, cap Roulette ticks, use short envelopes, avoid continuous loops, and validate on phone speakers. |
| Multiple audio contexts can consume browser resources. | Only the active feature controller unlocks a context; dispose on game exit/unmount. Games are mutually exclusive in `App.tsx`. |

### Feasible designs

| Option | Shape | Tradeoffs | Decision |
|---|---|---|---|
| A. Keep extending `features/charades/audioSynth.ts` | Add Impostor/Roulette cue names and import it directly everywhere. | Smallest diff, but makes Charades the permanent owner of a four-game platform service and compounds the current Category Bomb dependency leak. | Reject. |
| B. Neutral synth plus feature-owned controllers | Move synthesis to `features/audio`; each game/controller owns semantic triggers, gesture unlock, timers, and cleanup. | Moderate refactor; keeps domain pure, limits prop contracts, supports deterministic tests, and matches existing Charades/Bomb controller design. | **Recommend.** |
| C. Bundled recorded audio files | Add MP3/OGG assets and an asset player. | Richer sound design, but adds licensing/art direction, bundle/cache rules, decode behavior, and file/network concerns contrary to the current zero-asset pattern. | Defer unless the user explicitly requests art-directed recorded sound. |

## 6. Recommended architecture, data flow, security, and error behavior

### Neutral synthesis contract

Move the existing engine to a neutral module and retain a narrow interface:

```ts
export type AudioCue =
  | 'correct' | 'pass' | 'yes' | 'no' | 'maybe' | 'foul' | 'tick'
  | 'bomb-accept' | 'explode'
  | 'round-start' | 'handoff' | 'discussion-start'
  | 'voting-start' | 'vote-locked' | 'round-result'
  | 'roulette-start' | 'roulette-tick' | 'roulette-winner'

export interface AudioSynth {
  unlock(): Promise<boolean>
  play(cue: AudioCue): boolean
  playCountdown(second: number): boolean
  resetCountdown(): void
  setEnabled(enabled: boolean): void
  dispose(): Promise<void>
}
```

Represent each cue as one or more oscillator steps with `offset`, `frequency`, `duration`, `type`, and conservative `peakGain`. `play` schedules the finite steps against `context.currentTime`; no cue loops inside the synth. Existing cue names retain close equivalents to their current single-tone sound. Add `resetCountdown()` rather than relying on disable/enable as an implicit reset when a new round begins.

The engine must:

- lazily create and resume the context;
- return `false` before unlock, while disabled, or after a caught failure;
- avoid throwing when `window.AudioContext` is absent;
- schedule only finite oscillators and gain envelopes;
- close once on disposal and make later `play` calls safe no-ops;
- never store gameplay content or call external services.

### Impostor controller and action flow

`useImpostorAudio` should be instantiated in `AppContent` so one unlocked synth survives React swaps between Role Reveal, Discussion, Voting, Outlier Guess, and Game Over. It reads the global Sound preference, updates enabled state, and exposes semantic methods such as `startRound`, `handoff`, `startDiscussion`, `tickDiscussion`, `startVoting`, `lockVote`, `showResult`, `resetRound`, and `stop`.

Action sequence:

1. `LobbyScreen.submit` validates/setup-starts as today. Only after `gameStore.getState().game` confirms a new round, call `startRound()`. That method attempts unlock from the Start gesture and plays the generic start cue if available.
2. `RoleRevealScreen` keeps reveal/mask completely silent. On “I’ve seen my role,” capture the old reveal index/phase, call `confirmRole`, inspect the new state, then play neutral handoff for another player or discussion-start for the phase transition.
3. `DiscussionScreen` calls `tickDiscussion(remaining)` for 10 through 1 while the timer is running. Existing 500 ms synchronization may revisit the same second, so the synth/controller de-duplicates it. Pause produces no sound. “Proceed to voting” plays only after phase becomes `VOTING`.
4. `VotingScreen` keeps candidate selection silent. After `confirmVote`, play `vote-locked` if another voter/outlier step follows; play `round-result` only if the accepted action reaches `GAME_OVER`.
5. `OutlierGuessScreen` plays nothing for invalid input. After a valid confirm reaches another outlier, use the neutral handoff/lock cue; after `GAME_OVER`, use `round-result`.
6. `GameOverScreen` is silent on mount, including recovery. “Play again” is an intentional gesture; reset countdown, re-unlock if needed, and play the next round-start only after the store creates the round.
7. Abort, return to sessions, category change, and leaving Impostor dispose or reset pending audio state without changing the store.

### Roulette controller and action flow

`useRouletteAudio` is owned by `RouletteScreen` and accepts injectable clock functions for tests. It exposes `startSpin(durationMs, reducedMotion)`, `finishSpin()`, and `cancel()`.

1. Validate names and select the winner exactly as today.
2. From the Spin gesture, update enabled state, attempt unlock, play `roulette-start`, and begin visual state without blocking on failure.
3. For non-reduced motion, schedule a capped tick train (target 10–14 ticks) whose gaps grow toward `spinDurationMs`. The schedule approximates the wheel’s ease-out but does not drive selection or rotation.
4. When the existing guarded `finishSpin(token, selectedName)` accepts the current spin, cancel remaining ticks, play the winner flourish once, and preserve the current focus/ARIA announcement.
5. `clearResult`, name edits, roster import, back navigation, a newer spin token, and unmount cancel every scheduled tick. Reduced-motion mode schedules no tick train and reaches the existing immediate finish path.

### Sound preference UI

- Add a Device/Feedback Sound row to Impostor setup using `usePreferencesStore`.
- Add a compact Sound row to Roulette’s setup column before the spin action.
- Change the helper copy in Charades and Category Bomb to communicate that Sound is global, for example: “Generated here · applies to all games.”
- Keep the switch operable before audio unlock. Turning it off immediately makes all controller playback no-op; turning it on still requires the next qualifying user gesture to unlock/resume.
- Do not add a volume slider or store browser capability state.

### Security, accessibility, and error behavior

- Audio is never the only confirmation of start, accepted input, countdown, result, or winner. Existing visible and ARIA outputs stay intact.
- Sound choice never branches on private or user-authored content.
- Missing `AudioContext`, rejected `resume`, oscillator/gain errors, context closure, timer cancellation, and background suspension are caught or ignored by design. Gameplay proceeds.
- Returning from background may leave audio silent until a subsequent user gesture; do not show a blocking error or claim audio is available.
- No strobing, new motion, or changed focus behavior is introduced.
- Do not log names, roles, words, votes, or guesses in audio failure diagnostics. The current application has no telemetry, so console logging is unnecessary.

## 7. Contract, schema, migration, and compatibility changes

| Area | Change | Migration/compatibility |
|---|---|---|
| TypeScript audio contract | Move `AudioCue`, `AudioContextLike`, `AudioSynth`, and `createAudioSynth`; add new cue names and `resetCountdown`. | Update Charades, Category Bomb, and tests atomically. Preserve existing semantic methods and cue names. |
| Impostor component props | Add a narrow `ImpostorAudioController` dependency to phase/setup screens that need it, with test doubles in component tests. | No public/network API. Prefer one controller interface over raw synth imports in screens. |
| Roulette component/test dependency | Add optional injected audio controller or hook dependencies for deterministic tests. | Keep existing `random` and `spinDurationMs` test seams; default browser behavior remains unchanged. |
| Preferences | Reuse `soundEnabled` and `setSoundEnabled`. | No `PreferencesState` field, storage name, persistence version, or migration change. Existing disabled users stay disabled. |
| Game/session state | None. | Existing Impostor, Charades, Category Bomb sessions and Roulette drafts behave as before. Audio is not serialized. |
| Pack/stat schemas | None. | No migration. |
| PWA manifest/Workbox | None. | Generated audio ships in JS already covered by the existing cache glob. |
| Dependencies | None. | `package.json` and lockfile remain unchanged. |

## 8. Ordered implementation phases with exact owners

### Phase 1 — Neutralize and harden the existing audio engine

**Owners:** `src/features/audio/audioSynth.ts`, `src/features/audio/audioSynth.test.ts`, `src/features/charades/useCharadesDevices.ts`, `src/features/charades/useCharadesDevices.test.ts`, `src/features/category-bomb/useCategoryBombDevices.ts`, affected Category Bomb tests.

1. Move the synth and tests from Charades to `features/audio`.
2. Write failing tests for multi-step cue scheduling, `resetCountdown`, absent context, resume rejection, disabled playback, and idempotent disposal.
3. Expand cue definitions while preserving existing cue behavior and conservative output gain.
4. Update all known imports and dependency fakes; run the Charades and Category Bomb audio/flow suites before adding new consumers.
5. Remove the old files only after `rg` proves no remaining imports reference the Charades path.

### Phase 2 — Add Impostor semantic audio and global control

**Owners:** new `src/features/game/useImpostorAudio.ts` and test; `src/App.tsx`; `src/features/game/LobbyScreen.tsx`; `RoleRevealScreen.tsx`; `DiscussionScreen.tsx`; `VotingScreen.tsx`; `OutlierGuessScreen.tsx`; `GameOverScreen.tsx`; `GameFlow.test.tsx`; relevant App/preferences tests.

1. Write controller tests for enable changes, gesture unlock, countdown de-duplication/reset, accepted semantic cues, and cleanup.
2. Instantiate the controller at the App/Impostor flow boundary and pass a narrow interface to screens.
3. Add the global Sound switch to the lobby with clear cross-game copy.
4. Wrap each direct store action with before/after acceptance checks and the cue mapping from Section 6.
5. Add tests proving role reveal is not role-specific, candidate selection is silent, invalid guesses are silent, terminal sound occurs once per accepted action, and GAME_OVER mount/recovery is silent.
6. Confirm abort, category change, replay, and return-to-session cleanup.

### Phase 3 — Add cancellable Roulette sound

**Owners:** new `src/features/roulette/useRouletteAudio.ts` and test; `src/features/roulette/RouletteScreen.tsx`; `RouletteScreen.test.tsx`; `src/App.test.tsx`; `e2e/roulette.spec.ts`.

1. Write fake-timer tests for unlock/start, bounded decelerating ticks, reduced-motion no-tick behavior, winner once, cancellation, rapid replay, and unmount disposal.
2. Add the global Sound switch without changing name validation or roster import.
3. Connect audio to the existing spin token/duration and finish guard.
4. Test that invalid names produce no sound, a superseded spin cannot finish/play, reduced motion resolves without a tick train, and ARIA/focus behavior remains unchanged.

### Phase 4 — Normalize copy, regression coverage, and documentation

**Owners:** `CharadesSetupScreen.tsx`, `CategoryBombSetupScreen.tsx`, their tests, `README.md`, E2E/offline suites.

1. Normalize global Sound helper copy across all setup screens.
2. Run targeted unit/component suites, then the full test/lint/build commands.
3. Stub unsupported/rejected audio in E2E and prove Impostor/Roulette flows still complete.
4. Run production/offline recovery checks and verify no audio media request or cache entry exists.
5. Update README game instructions and offline/privacy notes.
6. Complete the physical-device matrix before considering rollout complete.

## 9. Verification matrix and acceptance criteria

| Verification area | Method | Pass condition |
|---|---|---|
| Shared synth contract | Vitest with fake `AudioContext` | Existing and new cues schedule finite steps; distinct cues differ; disabled/locked/failed/disposed states return false and never throw. |
| Shared ownership | `rg -n "charades/audioSynth|createAudioSynth|AudioCue" src` | No production consumer imports the removed Charades path; every direct synth consumer is intentional. |
| Preference compatibility | Existing/expanded `preferencesStore.test.ts` and setup component tests | Existing persisted `false` remains false; missing values default true; changing any game’s switch updates all consumers without a version bump. |
| Charades regression | `audioSynth`, device-controller, Get Ready, and flow tests | Correct/pass/Henyo/foul/countdown cues and all motion/wake/orientation behavior remain unchanged. |
| Category Bomb regression | device/flow/timer tests | Arm unlocks; accepted answer and explosion sound once; rejected/duplicate input stays silent; haptic/wake behavior remains unchanged. |
| Impostor privacy | Controller + `GameFlow.test.tsx` | Cue choice/call count is identical across Innocent/Impostor/Jester/Outlier reveals and contains no secret data. |
| Impostor action gating | Component tests with controller fake | Invalid setup/guess, candidate selection, rejected vote, remount, and hydration produce no completion cue; accepted transitions produce exactly the mapped cue. |
| Discussion timer | Fake-timer component test | Seconds 10–1 tick once each only while running; pause/resume does not duplicate a displayed second; open discussion has no ticks. |
| Roulette correctness | Existing domain/component tests | Winner selection, rotation, labels, duration, focus, announcements, import, and rapid input guards remain unchanged. |
| Roulette scheduler | Fake-timer hook/component tests | Tick count is bounded and decelerating; cancel/new spin/unmount clears all handles; winner plays once; reduced motion schedules no ticks. |
| Unsupported audio | Component/E2E with missing or rejecting `AudioContext` | All four games remain playable with no uncaught error or blocked action. |
| Accessibility | Testing Library plus manual screen-reader/keyboard pass | Visible/ARIA feedback remains sufficient with Sound off; switches have accessible names; no focus regression. |
| Offline/PWA | `npm run build`, offline Playwright flows, DevTools network inspection | All games and effects code load after cached production launch; no media request or manifest/cache rule is added. |
| Quality gate | `npm run test:run`, `npm run lint`, `npm run build`, targeted `npm run e2e` | Commands pass without modifying the unrelated dirty analysis document. |
| Physical devices | iOS Safari, installed iOS PWA, Android Chrome, installed Android PWA, desktop Chromium | First-gesture unlock, background/resume, mute/silent-mode expectations, speaker loudness, cleanup, and no-blocking fallback are acceptable. |

### Acceptance criteria

1. Impostor and Name Roulette provide distinct, short generated effects for the mapped events while Sound is enabled.
2. Existing Charades and Category Bomb cues still work and sound preference behavior remains compatible.
3. One persisted global Sound switch is visible from each game’s setup/entry experience and updates every game.
4. Turning Sound off makes all effects stop/no-op without affecting play; turning it back on takes effect from the next valid gesture without reload.
5. No Impostor sound reveals or implies secret role, word, hint, vote, player identity, or winner information.
6. Reloading/recovering a saved phase or result does not automatically play a cue.
7. Invalid, rejected, duplicate, or stale actions do not play success/result sounds.
8. Reduced-motion Roulette skips the long tick sequence; normal spins cancel all timers cleanly on edit, replay, exit, or unmount.
9. The feature adds no audio asset, dependency, network call, schema change, or service-worker media rule.
10. Unsupported or failing Web Audio never blocks any of the four games.

## 10. Rollout, rollback, observability, cleanup, and unverified boundaries

### Rollout

1. Land Phase 1 as a behavior-preserving refactor with targeted regression evidence.
2. Add Impostor and Roulette cues behind the already persisted `soundEnabled` switch.
3. Complete automated gates and desktop manual smoke tests.
4. Complete physical mobile/PWA checks, especially first-gesture unlock and resume-after-background.
5. Release normally; no data migration or staged server deployment is needed.

### Rollback

- First-line user rollback is the global Sound switch; all gameplay remains usable when disabled.
- Code rollback can remove the two new feature controllers and UI wiring while leaving the neutralized synth used by Charades/Category Bomb.
- If the neutral refactor itself regresses existing games, restore the prior Charades-owned engine/imports as one atomic change. No stored data requires reversal.
- No cache/data cleanup is necessary because no media asset or new persistence field is introduced.

### Observability

- The app has no telemetry and should not add it solely for audio.
- Use automated call-count/timer/context assertions and the physical-device checklist as release evidence.
- During manual QA, record browser/OS/install mode, Sound setting, unlock gesture, background/resume result, hardware mute behavior, and whether any action was blocked.
- Treat silence as a supported fallback unless it occurs on a verified supported/unmuted device after a qualifying gesture.

### Cleanup requirements

- Clear all Roulette tick/finish timeouts on cancellation and unmount.
- Reset countdown de-duplication between rounds.
- Close feature-owned contexts on game exit/unmount; tolerate already-closed contexts.
- Do not leave duplicate audio engines, old Charades import paths, compatibility shims without consumers, or dead test fakes.
- Preserve the unrelated modified `docs/feature-analysis/2026-11-14-forehead-charades-mobile-tilt.md`.

### Unverified boundaries

1. The user has not confirmed whether background music or recorded effects were intended; this plan deliberately scopes to synthesized SFX based on current architecture.
2. Exact cue composition, loudness, and subjective appeal require listening tests; automated frequency assertions cannot validate sound quality.
3. iOS Safari/PWA audio under hardware silent mode and after background suspension remains device/browser dependent.
4. Android vendor browsers and installed PWAs may differ in context limits and resume behavior.
5. No manual screen-reader or physical-device audio inspection was performed during planning.
6. The best acoustic match between Roulette ticks and its CSS cubic-bezier deceleration is approximate and should be tuned on-device without coupling correctness to animation frames.

## 11. Self-review result

- **Unsupported claims:** All current-state claims cite repository files, symbols/line regions, or the planning command output. Device behavior remains explicitly unverified.
- **Contradictions:** The plan consistently treats sound as optional, global, generated, and non-persisted; no phase-mount cue conflicts with the no-replay invariant.
- **Vague tasks:** Each implementation phase names concrete owners, contracts, trigger rules, cleanup, and test expectations.
- **Accidental expansion:** Music, recorded assets, volume controls, new haptics, analytics, and rule changes are explicit non-goals.
- **Missing consumers:** Searches covered the synth, preference, all four game flows, app shell, tests, PWA configuration, README, and E2E/offline suites. Complete coverage is not claimed beyond the inspected repository state.
- **Open decisions:** The only material product uncertainty is whether the original request intended music/recorded audio; implementation can proceed with this synthesized-SFX recommendation unless that intent changes.

