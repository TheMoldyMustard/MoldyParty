# Category Bomb roster-locking analysis

Date: 2026-12-18

## 1. Executive verdict

**Scope.** This report examines why Category Bomb can hide **Add player** around the first game start, whether that behavior is intentional, and the state/statistics effects of relaxing it.

**Verdict.** The behavior is intentionally encoded for a **saved session**, but the current lock begins earlier than the user-facing rationale suggests:

- On the untouched setup reached from **Create new session**, adding players is intended and supported. `createSession` leaves `activeSessionId` null, so `rosterLocked` is false (`src/store/categoryBombStore.ts:352`; `src/App.tsx:296-300`, `:330-341`).
- As soon as **Arrange players** or **Start large-group game** calls `startSetup`, the store creates and activates the saved session. If the user returns from placement/ready or selects **Review rules**, `activeCategoryBombSession` exists and `rosterLocked` becomes true—even if zero bombs have completed (`src/store/categoryBombStore.ts:372-406`; `src/App.tsx:214-235`, `:340`).
- The setup explicitly hides Add/Remove and disables names while locked, and a component test asserts that behavior (`src/features/category-bomb/CategoryBombSetupScreen.tsx:155-169`; `CategoryBombSetupFlow.test.tsx:42-54`).

Therefore: **if Add player is missing before the first press of Arrange/Start, that is not intended and is a bug. If it disappears after starting and returning to setup, that is the current intended behavior.**

**Recommendation.** Permit roster edits while `completedBombs === 0`, then lock once the first bomb has been recorded. This matches user expectation without creating historical-statistics ambiguity. Changing only the UI flag is unsafe: `startSetup` currently ignores submitted player names whenever an active session already exists.

## 2. Feature anatomy

1. Session creation stores only a pending name and deliberately has no active saved session yet.
2. First setup is editable and creates player IDs from the submitted roster.
3. `startSetup` persists the session, makes it active, creates zeroed `statsByPlayerId`, and creates the first round.
4. Returning from placement, ready, or results calls `editSetup`, which clears the round but preserves `activeSessionId`.
5. App routing treats any active Category Bomb session as a locked roster.
6. When starting again, the store uses `existing.players` instead of the newly submitted `playerNames`.
7. Completed-round statistics are keyed by player ID; hydration requires every saved player to have valid statistics.

The lock is therefore not merely presentational. It protects the invariant connecting `session.players`, round players, and `statsByPlayerId`.

## 3. Cascade map

| Edge | Provider | Interface | Consumer / effect | Effect | Risk | Confidence | Evidence | Disposition |
|---|---|---|---|---|---|---|---|---|
| R1 | Session manager | `createSession(name)` | Opens initial setup with no active session | Direct | Low | Confirmed | `src/App.tsx:296-300`; `src/store/categoryBombStore.ts:352` | Initial setup should remain editable |
| R2 | App routing | `Boolean(activeCategoryBombSession)` | Supplies `rosterLocked` to setup | Direct | High | Confirmed | `src/App.tsx:180-185`, `:330-341` | Replace with an explicit roster-edit policy |
| R3 | Setup UI | `rosterLocked` | Disables name inputs and removes Add/Remove controls | Direct | Medium | Confirmed | `CategoryBombSetupScreen.tsx:155-169` | UI must follow the store capability, not session existence alone |
| R4 | First start | `startSetup(...)` | Creates/activates session before any completed bomb | Stateful | High | Confirmed | `categoryBombStore.ts:372-406` | This is the premature-lock transition |
| R5 | Return/review flow | `onSetup` → `editSetup()` | Clears current round but retains active session | Transitive | Medium | Confirmed | `src/App.tsx:214-235`; `categoryBombStore.ts:371` | Preserve session, but expose editable status when stats are empty |
| R6 | Existing-session start | `existing?.players ?? playerNames...` | Ignores edited roster for every active session | Stateful/compatibility | High | Confirmed | `categoryBombStore.ts:373-375` | Must change together with R2/R3 |
| R7 | Statistics | `players` + `statsByPlayerId` | Round deltas and hydration validation rely on matching player IDs | Persisted/transitive | High | Confirmed | `categoryBombStats.ts:34-60`; `categoryBombStore.ts:245-267`, `:311-328` | Allow pre-stat replacement only, or design explicit historical-player semantics |
| R8 | Component test | Saved-session lock expectation | Prevents Add/Remove and name editing | Compatibility | Medium | Confirmed | `CategoryBombSetupFlow.test.tsx:42-54` | Split into zero-bomb editable and completed-session locked tests |

## 4. Isolation and ordered change

### Preferred cut: editable until the first completed bomb (R2–R8)

1. Define a store-level capability such as `canEditRoster = session.completedBombs === 0 && session.currentRound === null`. Avoid deriving policy solely from whether a session exists.
2. Pass that capability to setup. Keep the roster locked during an active round; returning through `editSetup` makes the zero-bomb session eligible.
3. Update `startSetup` so an existing zero-bomb session replaces `players` from the submitted roster and rebuilds zeroed `statsByPlayerId`. Preserve the session ID, name, category pool, and timestamps.
4. Once `completedBombs > 0`, preserve the current roster and lock behavior. This avoids deciding whether removed players' history is deleted, hidden, or retained.
5. Validate first entry, return from placement/ready, refresh of a zero-bomb setup-only session, the 12/13 layout transition after adding a player, and continued locking after one completed bomb.

**Compatibility.** No schema migration is required because existing fields already identify zero-bomb sessions. Persisted zero-bomb sessions become editable; completed sessions remain unchanged.

**Rollback.** Restore the App lock predicate to active-session existence and the existing-player preference in `startSetup`; saved data remains compatible.

### Broader alternative: add-only after statistics (R6–R7)

Allowing a new player in established sessions is possible, but requires stable ID allocation, initializing their statistics, defining whether player ordering changes, and keeping removal/rename rules separate. It has a larger behavioral surface and is unnecessary to solve the first-start surprise.

## 5. Improvements

### Required decoupling

Move roster-edit authority from the App's `Boolean(activeSession)` check into an explicit store/domain capability tied to session progress. The store must enforce the same rule as the UI.

### Optional enhancements

1. Change the locked notice to explain the threshold: “The roster locks after the first completed bomb to preserve player statistics.”
2. Add a distinct **Edit players** action during placement/ready so the escape path is discoverable.
3. If add-only established-session support is later desired, allocate persistent UUID player IDs rather than index-derived IDs.

## 6. Uncertainty and coverage boundary

- The user's exact screen was not observed. The verdict therefore distinguishes initial untouched setup from setup revisited after the first start transition.
- Runtime browser reproduction was not required to establish the current policy because the UI branch, route state, store behavior, and explicit test agree.
- Focused searches covered Category Bomb session creation/continuation, setup routing, roster controls, first start, return/review flow, persistence validation, statistics ownership, and tests. No additional dependency was found within the inspected scope.
