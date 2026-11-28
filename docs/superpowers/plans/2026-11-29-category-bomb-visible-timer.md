# Category Bomb Visible Timer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let Category Bomb players choose a hidden, numeric, circular, or combined countdown and an inclusive whole-second fuse range.

**Architecture:** Keep the existing absolute `deadlineMs` timer and expiry transitions authoritative. Persist display/range settings with each saved session and round, migrate legacy payloads to hidden mode with their former player-scaled range, and render a display-only timer derived from the deadline.

**Tech Stack:** React 19, TypeScript, Zustand persist, Vitest/Testing Library, Playwright, CSS.

**Spec:** `docs/feature-analysis/2026-11-29-category-bomb-timer-options.md`

## Global Constraints

- Timer display values are exactly `hidden | number | circle | both`.
- Fuse ranges are inclusive whole seconds; validation allows 1–600 seconds and requires minimum ≤ maximum.
- New sessions default to hidden display and 60–120 seconds.
- Existing persisted sessions/rounds migrate to hidden display and the former formula `20 + 3n` through `30 + 5n`.
- Pass-time bonuses remain independent and may extend the visible deadline.
- Hidden mode renders no `role="timer"` and exposes no remaining value.
- Expiry, action-token races, statistics, offline recovery, and exact deadlines remain unchanged.

## Review Focus

- A pass bonus extends the deadline while a visible ring is active: displayed time and progress must increase consistently.
- A v2 payload with setup but no current round must remain usable and receive legacy timer defaults.
- A v2 active payload hydrated after expiry must explode once without rerolling its deadline.
- At 320–390 px portrait and 667×375 landscape, timer, category, abort, seats/bomb, and foul controls must not overlap.
- Circle-only mode must expose one accessible remaining-time timer without showing digits visually.

---

### Task 1: Domain timer contract and sampling

**Files:**
- Modify: `src/domain/categoryBomb.ts`
- Modify: `src/domain/categoryBomb.test.ts`
- Modify: `src/domain/categoryBombStats.test.ts`

**Interfaces:**
- Produces: `CategoryBombTimerDisplay`, settings fields `timerDisplay`, `fuseMinSeconds`, `fuseMaxSeconds`, and `sampleCategoryBombDurationMs(settings, random)`.

- [ ] Add failing domain tests for all display values, invalid/non-integer/out-of-bounds/reversed ranges, and inclusive 60–120 sampling.
- [ ] Run `npm run test:run -- src/domain/categoryBomb.test.ts` and confirm failures are caused by the missing timer contract.
- [ ] Implement the types, validation, normalization, and settings-based duration sampler; arm/replay continue using one sampled absolute deadline.
- [ ] Update existing test fixtures with hidden 60–120 settings and run the two domain test files green.

### Task 2: Store persistence, migration, and app/setup propagation

**Files:**
- Modify: `src/store/categoryBombStore.ts`
- Modify: `src/store/categoryBombStore.test.ts`
- Modify: `src/App.tsx`
- Modify: `src/App.test.tsx`
- Modify: `src/features/category-bomb/CategoryBombSetupScreen.tsx`
- Modify: `src/features/category-bomb/CategoryBombSetupFlow.test.tsx`

**Interfaces:**
- Consumes: Task 1 timer types/settings validation.
- Produces: `CategoryBombTimerSettingsDraft`, timer fields in `CategoryBombSessionSetup`, setup initial props, and v3 tolerant migration.

- [ ] Add failing store/setup/app tests for defaults, custom 60–120 settings, invalid ranges, rule review/continuation, and v2 active/setup-only migration using the former player formula.
- [ ] Run the focused store/setup tests and confirm expected failures.
- [ ] Add timer draft/defaults, propagate settings through start/setup/session/app drafts, bump persistence to v3, and migrate before validation.
- [ ] Run focused tests green, including expired hydration and malformed-session isolation.

### Task 3: Visible timer component and responsive active layout

**Files:**
- Create: `src/features/category-bomb/CategoryBombTimer.tsx`
- Create: `src/features/category-bomb/CategoryBombTimer.test.tsx`
- Modify: `src/features/category-bomb/CategoryBombActiveScreen.tsx`
- Modify: `src/features/category-bomb/CategoryBombFlow.test.tsx`
- Modify: `src/styles.css`

**Interfaces:**
- Consumes: `CategoryBombTimerDisplay`, `deadlineMs`, `startedAtMs`.
- Produces: a presentation-only timer with one accessible `role="timer"` in visible modes and no DOM in hidden mode.

- [ ] Add failing component/flow tests for hidden, number, circle, both, exact `ceil` seconds, progress fraction, and pass-extension gain.
- [ ] Run focused UI tests and confirm expected failures.
- [ ] Implement the timer component, update the active-screen lifecycle tick without introducing a second expiry authority, and add top-right safe-area styles plus reduced-motion behavior.
- [ ] Run focused UI tests green and verify foul/answer/expiry tests remain green.

### Task 4: End-to-end coverage and documentation

**Files:**
- Modify: `e2e/category-bomb.spec.ts`
- Modify: `e2e/offline.spec.ts`
- Modify: `README.md`
- Modify: `docs/qa/2026-11-20-category-bomb.md`

**Interfaces:**
- Consumes: Tasks 1–3 completed behavior.

- [ ] Add Playwright assertions for setup controls, visible modes, hidden compatibility, responsive geometry, and persisted/offline recovery.
- [ ] Run the focused Playwright tests and confirm any new failure precedes test-driven fixes.
- [ ] Make only corrections required by the E2E failures and update user/QA documentation.
- [ ] Run full unit tests, lint, build, and Category Bomb/offline E2E suites.
