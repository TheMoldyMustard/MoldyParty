# MoldyParty Light Board-Game UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace MoldyParty’s dark-first interface with the approved soft-butter, family-friendly tabletop design across every visible screen without changing game behavior.

**Architecture:** Add semantic light-theme tokens and shared primitives in the existing global stylesheet, then migrate one screen or tightly coupled screen state at a time. Preserve the current React view/state architecture, accessible contracts, local persistence, and offline behavior; keep compatibility token aliases until the final audit.

**Tech Stack:** React 19, TypeScript 6, Vite 8, Zustand, Dexie, Vitest, Testing Library, Playwright, CSS/Tailwind import.

**Spec:** `docs/feature-plans/2026-12-14-light-board-game-ui-redesign.md`

## Global Constraints

- Light mode is the only implemented theme; dark mode and a theme switcher are out of scope.
- Use semantic CSS variables; screen selectors must not introduce new dark-plum page surfaces.
- Preserve all game rules, stores, persistence schemas, offline behavior, view transitions, and device-service behavior.
- Preserve 48px primary touch targets, safe areas, keyboard operation, visible focus, reduced motion, and privacy masking.
- Home uses a manual native-scroll Featured Deck carousel with scroll snap, previous/next controls, keyboard support, position indication, and no autoplay.
- Primary card artwork uses local game-piece SVG/CSS illustrations, not platform emoji.
- Preserve the unrelated modification to `docs/feature-analysis/2026-11-14-forehead-charades-mobile-tilt.md`.
- Update the feature-plan progress checkbox only after the owning task’s focused verification passes.
- Do not commit unless the user separately asks for commits.

## Review Focus

- At 320px width, carousel peeking, setup forms, private cards, tables, boards, and dialogs must avoid page-level horizontal overflow; owning tasks add or retain narrow-width coverage.
- Keyboard-only users must reach carousel cards, ballot choices, dialogs, and every primary action with a visible focus ring; Home, Voting, and overlay tasks pin this behavior.
- Reduced-motion users must retain usable carousel, Charades, Category Bomb, and Roulette state changes without decorative animation; owning tasks verify the media-query fallback.
- Restored/offline games must render the same redesigned active surface without leaking secret content or resetting state; active-screen tasks retain existing offline/e2e flows.
- Long player, pack, category, and secret-word text must wrap without covering controls; setup, reveal, board, and results tasks retain or add long-content assertions.

---

### Task 0: Light-theme foundation and UI primitives

**Files:**
- Modify: `src/styles.css`
- Modify: `src/App.test.tsx`
- Modify: `docs/feature-plans/2026-12-14-light-board-game-ui-redesign.md`

**Interfaces:**
- Produces: semantic CSS variables `--page-bg`, `--surface`, `--surface-raised`, `--text`, `--text-muted`, `--brand`, `--brand-soft`, `--border`, `--focus`, `--danger`, `--success`, `--info`, and per-game accent variables; compatibility aliases `--ink`, `--cream`, `--lime`, `--coral`, `--plum`.

- [x] Add an App shell test named `uses the light theme contract` asserting the root/home surface exposes the new light-theme hook and existing game launch controls remain present.
- [x] Run `npm run test:run -- src/App.test.tsx` and confirm the new assertion fails before implementation.
- [x] Implement the semantic tokens, light page, shared button/panel/input/dialog/focus/error/disabled primitives, compatibility aliases, and reduced-motion baseline in `src/styles.css`.
- [x] Run `npm run test:run -- src/App.test.tsx`, `npm run lint`, and `npm run build`; all must pass.
- [x] Mark Goal 0 complete in the feature plan.

### Task 1: Home Featured Deck carousel

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/styles.css`
- Modify: `src/App.test.tsx`
- Test: `e2e/offline.spec.ts`, `e2e/game-flow.spec.ts`, `e2e/charades-flow.spec.ts`, `e2e/category-bomb.spec.ts`, `e2e/roulette.spec.ts`
- Create or modify: local mascot/game-piece assets under `public/icons/`

**Interfaces:**
- Consumes: Task 0 semantic tokens and primitives.
- Produces: accessible manual carousel with four stable game IDs and previous/next navigation.

- [x] Add App tests asserting one carousel region, four game cards, previous/next controls, active position text, no autoplay timer, and keyboard-accessible launch controls.
- [x] Run the focused App tests and confirm the carousel assertions fail.
- [x] Implement the blob wordmark, local game-piece art, native horizontal scroll snap, peeking card layout, controls, active index synchronization, and reduced-motion behavior.
- [x] Run `npm run test:run -- src/App.test.tsx`, `npm run build`, and the five existing entry/offline Playwright specs.
- [x] Mark Goal 1 complete.

### Task 2: Shared saved-session list

**Files:**
- Modify: `src/features/sessions/SavedSessionManager.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/sessions/SavedSessionManager.test.tsx`
- Test: `src/App.test.tsx`

**Interfaces:**
- Consumes: Task 0 form, button, panel, notice, and dialog primitives.
- Produces: one light score-sheet session surface for all three session-based games.

- [x] Add tests for empty, populated, notice, create, rename, and delete-dialog visual hooks while preserving callbacks.
- [x] Run the session-manager test and confirm new hook assertions fail.
- [x] Implement the shared session list/card/form/dialog treatment without changing props.
- [x] Run the session-manager and App tests plus build.
- [x] Mark Goal 2 complete.

### Task 3: Shared session statistics views

**Files:**
- Modify: `src/features/game/SessionStatsTable.tsx`
- Modify: `src/features/charades/CharadesSessionStatsTable.tsx`
- Modify: `src/features/category-bomb/CategoryBombSessionStatsTable.tsx`
- Modify: `src/styles.css`
- Modify: relevant flow tests if a missing overflow wrapper contract is exposed.

**Interfaces:**
- Consumes: Task 2 session surface.
- Produces: shared light scorecard/table classes with contained horizontal scrolling.

- [x] Add or extend table tests to assert named tables, row headers, totals, and a contained overflow wrapper for each game.
- [x] Run focused tests and confirm any new wrapper assertion fails.
- [x] Implement the shared scorecard/table treatment without changing data calculation.
- [x] Run App, Charades flow, Category Bomb flow, and build checks.
- [x] Mark Goal 3 complete.

### Task 4: Impostor setup

**Files:**
- Modify: `src/features/game/LobbyScreen.tsx`
- Modify: `src/features/game/PlayerEditor.tsx`
- Modify: `src/features/game/CategoryPicker.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/game/GameFlow.test.tsx`

**Interfaces:**
- Consumes: Task 0 setup primitives.
- Produces: reusable light setup patterns subsequently consumed by Charades and Category Bomb.

- [x] Add tests for selected/disabled/error hooks, long pack names, and all existing rule controls.
- [x] Run GameFlow tests and confirm new visual-contract assertions fail.
- [x] Implement tabletop roster, category tiles, grouped rules, switches, errors, and primary start action.
- [x] Run GameFlow, App, build, and lint checks.
- [x] Mark Goal 4 complete.

### Task 5: Pack manager and AI prompt helper

**Files:**
- Modify: `src/features/packs/PackManager.tsx`
- Modify: `src/features/packs/AiPromptHelper.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/packs/PackManager.test.tsx`
- Modify: `src/features/packs/AiPromptHelper.test.tsx`

**Interfaces:**
- Consumes: Task 0 forms/notices and Task 4 pack-tile language.
- Produces: light editor/import/prompt surface while retaining `onImported(packId: string)`.

- [x] Add tests for new surface hooks across saved, editor, import, prompt, copy-success, and error states.
- [x] Run both focused suites and confirm the new assertions fail.
- [x] Implement the visual migration without changing repository or parser contracts.
- [x] Run pack component tests, build, and lint.
- [x] Mark Goal 5 complete.

### Task 6: Shared pass-device mask

**Files:**
- Modify: `src/features/game/PassDeviceMask.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/game/GameFlow.test.tsx`

**Interfaces:**
- Consumes: Task 0 private-card primitives.
- Produces: opaque face-down handoff card consumed by Voting and Outlier Guess.

- [x] Add a privacy test asserting the mask exposes no secret text and both primary/optional secondary actions remain reachable.
- [x] Run GameFlow tests and confirm the new surface assertion fails.
- [x] Implement the light-page, face-down-card treatment without changing props or copy contracts.
- [x] Run GameFlow and build checks.
- [x] Mark Goal 6 complete.

### Task 7: Impostor role reveal

**Files:**
- Modify: `src/features/game/RoleRevealScreen.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/game/GameFlow.test.tsx`
- Test: `e2e/game-flow.spec.ts`

**Interfaces:**
- Consumes: Task 6 privacy language.
- Produces: face-down/face-up physical role card states while preserving reveal handlers.

- [x] Extend reveal tests for visual state hooks, long secret wrapping, keyboard reveal, blur, pointer cancel, and threshold behavior.
- [x] Run focused tests and confirm new visual-state assertions fail.
- [x] Implement the two-sided card treatment without altering privacy behavior.
- [x] Run GameFlow, game-flow Playwright, and build checks.
- [x] Mark Goal 7 complete.

### Task 8: Impostor discussion

**Files:**
- Modify: `src/features/game/DiscussionScreen.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/game/GameFlow.test.tsx`

**Interfaces:**
- Consumes: Task 0 timer/button primitives.
- Produces: timer tile and hint-card treatment.

- [x] Add tests for timed, untimed, running, and stopped visual states plus the primary voting action.
- [x] Run focused tests and confirm new assertions fail.
- [x] Implement the discussion surface without changing timer commands.
- [x] Run GameFlow and build checks.
- [x] Mark Goal 8 complete.

### Task 9: Impostor voting

**Files:**
- Modify: `src/features/game/VotingScreen.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/game/GameFlow.test.tsx`
- Test: `e2e/game-flow.spec.ts`

**Interfaces:**
- Consumes: Task 6 handoff and Task 0 selectable-tile primitives.
- Produces: ballot tiles with selected/unselected/skip/multi-select states.

- [x] Add tests proving selection is represented by `aria-pressed` or equivalent semantics as well as visual classes.
- [x] Run GameFlow tests and confirm new semantic assertions fail if absent.
- [x] Implement ballot styling and any necessary selection semantics without changing vote rules.
- [x] Run GameFlow, game-flow Playwright, and build checks.
- [x] Mark Goal 9 complete.

### Task 10: Outlier private guess

**Files:**
- Modify: `src/features/game/OutlierGuessScreen.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/game/GameFlow.test.tsx`

**Interfaces:**
- Consumes: Task 6 handoff and Task 0 form/verdict primitives.
- Produces: light guess card with accessible result status.

- [x] Add tests for empty entry, submitted guess, verdict status, and keyboard operation.
- [x] Run focused tests and confirm new hook/status assertion fails.
- [x] Implement the guess card and verdict treatment without changing game commands.
- [x] Run GameFlow and build checks.
- [x] Mark Goal 10 complete.

### Task 11: Impostor results

**Files:**
- Modify: `src/features/game/GameOverScreen.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/game/GameFlow.test.tsx`
- Test: `src/App.test.tsx`, `e2e/game-flow.spec.ts`

**Interfaces:**
- Consumes: Task 3 scorecard patterns.
- Produces: celebratory results, role roster, outcome cards, and ranked actions.

- [x] Add tests for result hierarchy hooks, all role outcomes, and navigation actions without decorative-motion dependency.
- [x] Run focused tests and confirm new hook assertions fail.
- [x] Implement the score-table result surface with restrained token/confetti decoration.
- [x] Run GameFlow, App, game-flow Playwright, and build checks.
- [x] Mark Goal 11 complete.

### Task 12: Forehead Charades setup

**Files:**
- Modify: `src/features/charades/CharadesSetupScreen.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/charades/CharadesFlow.test.tsx`

**Interfaces:**
- Consumes: Task 4 setup patterns and Task 5 pack patterns.
- Produces: Charades-specific light setup surface.

- [x] Add tests for mode, pack, timer, tilt, device, warning, locked roster, and legacy notice hooks.
- [x] Run Charades flow tests and confirm new assertions fail.
- [x] Apply the shared setup system without changing defaults or validation.
- [x] Run Charades flow, App, build, and lint checks.
- [x] Mark Goal 12 complete.

### Task 13: Forehead Charades get-ready screen

**Files:**
- Modify: `src/features/charades/GetReadyScreen.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/charades/GetReadyScreen.test.tsx`

**Interfaces:**
- Consumes: Task 6 face-down-card and Task 0 status primitives.
- Produces: player/device/orientation/countdown readiness states.

- [x] Extend tests for permission, unavailable device, countdown, exit, and visible state semantics.
- [x] Run focused tests and confirm new state-hook assertions fail.
- [x] Implement the get-ready card without changing countdown or device control.
- [x] Run GetReady, Charades flow, and build checks.
- [x] Mark Goal 13 complete.

### Task 14: Forehead Charades active round

**Files:**
- Modify: `src/features/charades/ActiveRoundScreen.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/charades/CharadesFlow.test.tsx`
- Test: `e2e/charades-flow.spec.ts`

**Interfaces:**
- Consumes: Task 0 active-state colors and safe-area primitives.
- Produces: high-legibility active prompt/timer/feedback surface.

- [x] Add assertions for correct/pass/foul feedback, timer, exit, and non-color state text.
- [x] Run focused tests and confirm new assertions fail where hooks are absent.
- [x] Implement the active screen without changing tilt, touch, keyboard, audio, haptic, wake-lock, or orientation behavior.
- [x] Run Charades flow, device-service tests, Charades Playwright, and build checks.
- [x] Mark Goal 14 complete.

### Task 15: Forehead Charades round summary

**Files:**
- Modify: `src/features/charades/RoundSummaryScreen.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/charades/CharadesFlow.test.tsx`

**Interfaces:**
- Consumes: Task 3 scorecard patterns.
- Produces: per-round result sheet and action hierarchy.

- [x] Add tests for correct/pass rows, long items, counts, next-round, and finish actions.
- [x] Run focused tests and confirm new visual-hook assertions fail.
- [x] Implement the compact round score sheet.
- [x] Run Charades flow and build checks.
- [x] Mark Goal 15 complete.

### Task 16: Forehead Charades session summary

**Files:**
- Modify: `src/features/charades/SessionSummaryScreen.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/charades/CharadesFlow.test.tsx`
- Test: `e2e/charades-flow.spec.ts`

**Interfaces:**
- Consumes: Task 3/15 scorecard patterns.
- Produces: final session celebration/ranking surface.

- [x] Add tests for tracked and legacy summary variants plus return navigation.
- [x] Run focused tests and confirm new hook assertions fail.
- [x] Implement the session summary treatment without changing statistics.
- [x] Run Charades flow, Charades Playwright, and build checks.
- [x] Mark Goal 16 complete.

### Task 17: Category Bomb setup

**Files:**
- Modify: `src/features/category-bomb/CategoryBombSetupScreen.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/category-bomb/CategoryBombSetupFlow.test.tsx`

**Interfaces:**
- Consumes: Task 4 shared setup patterns.
- Produces: Bomb-specific setup fields and notices.

- [x] Add tests for turn policy, fuse, bonus, timer display, locked roster, validation, and mode notices.
- [x] Run setup-flow tests and confirm new assertions fail.
- [x] Apply the light setup system without changing numeric validation or setup payloads.
- [x] Run setup-flow, Bomb flow, App, and build checks.
- [x] Mark Goal 17 complete.

### Task 18: Category Bomb placement

**Files:**
- Modify: `src/features/category-bomb/CategoryBombPlacementScreen.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/category-bomb/CategoryBombSetupFlow.test.tsx`

**Interfaces:**
- Consumes: Task 0 game-piece and board tokens.
- Produces: light tabletop board/seat/placement-arrow treatment.

- [x] Add tests for board semantics, selected seat, long names, supported player counts, back, and arm actions.
- [x] Run setup-flow tests and confirm new hook assertions fail.
- [x] Implement the tabletop board without changing placement calculations.
- [x] Run setup-flow and build checks.
- [x] Mark Goal 18 complete.

### Task 19: Category Bomb ready screen

**Files:**
- Modify: `src/features/category-bomb/CategoryBombReadyScreen.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/category-bomb/CategoryBombSetupFlow.test.tsx`

**Interfaces:**
- Consumes: Task 18 board and Task 6 face-up card patterns.
- Produces: category readiness card.

- [x] Add tests for long category wrapping, board context, and arm/back actions.
- [x] Run setup-flow tests and confirm new hook assertions fail.
- [x] Implement the ready-state treatment without changing arm behavior.
- [x] Run setup-flow and build checks.
- [x] Mark Goal 19 complete.

### Task 20: Category Bomb active screen

**Files:**
- Modify: `src/features/category-bomb/CategoryBombActiveScreen.tsx`
- Modify: `src/features/category-bomb/CategoryBombTimer.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/category-bomb/CategoryBombFlow.test.tsx`
- Modify: `src/features/category-bomb/CategoryBombTimer.test.tsx`
- Test: `e2e/category-bomb.spec.ts`

**Interfaces:**
- Consumes: Task 18 board and Task 0 active-state/safe-area tokens.
- Produces: active board, timer variants, bomb control, pass arrow, foul state, and award overlay.

- [x] Extend tests for every display mode, active player, timer variants, foul hold, award, exit, and state labels.
- [x] Run focused tests and confirm new hook/semantic assertions fail.
- [x] Implement the active light tabletop without changing timer/device/game commands.
- [x] Run Bomb flow/timer suites, Bomb Playwright, and build checks.
- [x] Mark Goal 20 complete.

### Task 21: Category Bomb explosion/results

**Files:**
- Modify: `src/features/category-bomb/CategoryBombExplosionScreen.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/category-bomb/CategoryBombFlow.test.tsx`
- Test: `e2e/category-bomb.spec.ts`

**Interfaces:**
- Consumes: Task 3 scorecard and Task 20 Bomb tokens.
- Produces: family-friendly explosion/result state and action hierarchy.

- [x] Add tests for timer/foul outcomes, summary, replay, review rules, and return actions.
- [x] Run Bomb flow tests and confirm new hook assertions fail.
- [x] Implement the result treatment without changing scoring or navigation.
- [x] Run Bomb flow, Bomb Playwright, and build checks.
- [x] Mark Goal 21 complete.

### Task 22: Name Roulette

**Files:**
- Modify: `src/features/roulette/RouletteScreen.tsx`
- Modify: `src/styles.css`
- Modify: `src/features/roulette/RouletteScreen.test.tsx`
- Test: `e2e/roulette.spec.ts`

**Interfaces:**
- Consumes: Task 0 form/panel/state tokens and Home Roulette game-piece language.
- Produces: light setup, wheel, empty, spinning, and winner states.

- [x] Extend tests for manual/borrowed rosters, empty state, large roster, winner, focus, back action, and reduced-motion behavior.
- [x] Run focused tests and confirm new hook assertions fail.
- [x] Implement the Roulette surface without changing roster or winner logic.
- [x] Run Roulette component/Playwright tests and build.
- [x] Mark Goal 22 complete.

### Task 23: Global overlays and PWA prompts

**Files:**
- Modify: `src/features/game/AbortGameDialog.tsx`
- Modify: `src/components/InstallPrompt.tsx`
- Modify: `src/components/UpdatePrompt.tsx`
- Modify: `src/styles.css`
- Modify or create focused component tests where missing.

**Interfaces:**
- Consumes: Task 0 dialog/notice/button tokens and approved mascot.
- Produces: consistent safe-area modal and PWA prompt treatment.

- [x] Add tests for cancel/confirm focus behavior, destructive emphasis, install dismissal/action, update action, and prompt visibility.
- [x] Run focused tests and confirm missing visual/semantic assertions fail.
- [x] Implement overlay/prompt styling and sparing mascot use without changing event contracts.
- [x] Run focused tests, App tests, offline Playwright, and build.
- [x] Mark Goal 23 complete.

### Task 24: Cross-screen consistency and accessibility audit

**Files:**
- Modify: all previously touched UI/test files only as evidence requires.
- Modify: `public/icons/icon-192.svg`, `public/icons/icon-512.svg`, `public/icons/icon-maskable.svg`, `public/icons/moldy-mark.svg` after final small-size/maskable review.
- Modify: `src/styles.css`
- Modify: `docs/feature-plans/2026-12-14-light-board-game-ui-redesign.md`

**Interfaces:**
- Consumes: Tasks 0–23.
- Produces: final consistent light theme with obsolete aliases/literals removed and complete PWA icon family.

- [x] Search for old raw plum page colors, compatibility aliases, emoji primary artwork, obsolete selectors, and missing semantic tokens; record every remaining intentional exception in the feature plan.
- [x] Run accessibility/responsive checks at 320px, 375px, 768px, desktop, and supported gameplay orientations; add a regression test for every discovered defect before fixing it.
- [x] Fix discovered consistency, contrast, focus, text-zoom, reduced-motion, safe-area, overflow, offline restore, and asset issues; remove aliases only after zero-consumer searches.
- [x] Run `npm run lint`, `npm run test:run`, `npm run build`, and `npm run e2e`; all must pass.
- [x] Mark Goal 24 complete and change the feature-plan status to `implemented and verified`.
