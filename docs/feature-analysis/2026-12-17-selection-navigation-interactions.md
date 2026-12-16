# Selection and carousel navigation interaction isolation analysis

Date: 2026-12-17

## 1. Executive verdict

**Scope assumption.** The bounded feature is “user-directed selection state”: Impostor ballot selection and Featured Deck carousel selection are analyzed together because both regressions occur when a second input should replace or advance an existing selection. This report does not reopen vote-counting rules or redesign the carousel.

**Owners.** Ballot presentation is owned by `VotingScreen`, transient ballot state by `gameStore.castVote`, and confirmed ballot rules by `recordVote`. Carousel presentation, navigation, and observed scroll state are all local to `HomeScreen` in `App.tsx`.

**Verdict.** Both reports are confirmed, but have independent causes:

- With one impostor, `castVote` caps `pendingVote` at one ID and silently returns the existing array when another unselected player is clicked. The second tile still receives hover styling, so it appears interactive without becoming `aria-pressed`. This is deterministic state logic, not a CSS selection failure.
- The carousel has two writers for `activeIndex`: `moveTo` writes the requested card immediately, while `syncActiveCard` writes the card nearest every intermediate smooth-scroll position. Browser reproduction showed the second click select Category Bomb, an intermediate scroll event revert the status to Forehead Charades 50 ms later, and a later event restore Category Bomb. On slower devices this can look like the second click repeated or failed.

Coupling is low-moderate. The ballot fix belongs in the transient store action and must preserve multi-impostor selection, skip, privacy reset, and domain validation. The carousel fix is App-local but affects the card highlight, dots, live status, and Previous/Next disabled states together. Neither fix needs persistence or domain-schema migration.

**Recommendation.** For a one-target ballot, clicking a different candidate should atomically replace the prior candidate. Preserve toggle and bounded accumulation for multi-impostor ballots; at capacity, make the limit explicit instead of silently pretending another tile can be selected. For the carousel, separate the commanded target from the scroll-observed card and prevent intermediate programmatic scroll events from overriding the target; manual swipe/trackpad scrolling should remain the observed-state path.

## 2. Feature anatomy

### Ballot flow

```text
VotingScreen tile click
  → castVote(playerId)
  → pendingVote: string[] | null | undefined
  → aria-pressed / data-state / selected class
  → confirmVote()
  → recordVote(pendingVote)
  → private VoteRecord or collective Group Vote result
```

`undefined` means no pending decision, `null` means Skip, and an array contains selected player IDs. Both private and Group Vote use the same selection action. `impostorCount` is the maximum selection count. Confirmed input is validated again by `recordVote`; pending state is deliberately cleared on phase changes and hydration.

The defect is the full-capacity branch at `gameStore.ts:580-584`: if the clicked ID is new and `selected.length === impostorCount`, `next` is the unchanged `selected` array. For the default `impostorCount === 1`, that prevents the expected radio-like replacement.

### Carousel flow

```text
Previous / Next / Arrow key
  → moveTo(activeIndex ± 1)
  → setActiveIndex(target)
  → scrollIntoView({ behavior: 'smooth' })
  → multiple rail scroll events
  → syncActiveCard()
  → setActiveIndex(nearest card)
```

`activeIndex` controls four visible contracts: selected-card styling, dot position, live status text, and arrow disabled state. The rail is also natively scrollable with scroll snap, so observed scroll still must update selection for touch and trackpad users. The problem is not native scrolling itself; it is treating intermediate positions during a commanded smooth scroll as new user intent.

Runtime evidence on Chromium at 390×844 after two Next clicks: `Game 3: Category Bomb` at scrollLeft 326, then `Game 2: Forehead Charades` at scrollLeft 363 after 50 ms, then `Game 3` at scrollLeft 599 after another 100 ms. The final state recovered in the inspected browser, but the backwards highlight/status transition is confirmed.

## 3. Cascade map

| Edge | Provider | Interface | Consumer | Effect | Risk | Confidence | Evidence | Disposition |
|---|---|---|---|---|---|---|---|---|
| SN-1 | `VotingScreen` | candidate `onClick`, `aria-pressed`, `data-state` | player and assistive technology | Direct selection command and feedback | High | Confirmed | `src/features/game/VotingScreen.tsx:12-41` | Preserve semantics; add replacement-state coverage |
| SN-2 | `gameStore.castVote` | bounded `pendingVote` array | `VotingScreen`, `confirmVote` | Direct cause: a new target is ignored at capacity | High | Confirmed | `src/store/gameStore.ts:576-584` | Replace when limit is one; retain distinct bounded multi-select |
| SN-3 | `GameState.impostorCount` | selection maximum | store and domain | Shared rule for one- and multi-target ballots | High | Confirmed | `src/domain/types.ts:87,112`; `src/domain/game.ts:207-208` | Preserve as authoritative maximum |
| SN-4 | `confirmVote` | `pendingVote` → `recordVote` | private ballots, Group Vote, results | Transitive confirmed-vote boundary | High | Confirmed | `src/store/gameStore.ts:586-596`; `src/domain/game.ts:201-255` | Do not change domain/result contracts |
| SN-5 | persistence/phase transitions | clear pending vote/readiness | reload and privacy handoffs | Operational privacy invariant | High | Confirmed | reset sites in `src/store/gameStore.ts:471-573,681-766`; hydration test at `src/store/gameStore.test.ts:528-539` | Preserve; no migration |
| SN-6 | carousel controls and keyboard | `moveTo(activeIndex ± 1)` | `activeIndex`, smooth scroll | Direct command source | High | Confirmed | `src/App.tsx:64-89,103-109` | Base commands on a stable target ref/controller |
| SN-7 | rail | `onScroll` → `syncActiveCard` | `activeIndex` | Direct competing writer during smooth animation | High | Confirmed | `src/App.tsx:71-79,111`; runtime trace above | Ignore/suppress intermediate programmatic positions or reconcile on scroll end |
| SN-8 | `activeIndex` | card `data-active`, dots, status, arrow disabled state | visual and accessible carousel state | Transitive inconsistency when index rolls backward | Medium | Confirmed | `src/App.tsx:107-130`; `src/styles.css:119-139` | Keep all consumers on one settled index |
| SN-9 | native rail + scroll snap | touch/trackpad/manual scroll | `syncActiveCard` | Direct manual-navigation path that must remain | Medium | Confirmed | `src/styles.css:117-118`; `src/App.tsx:111` | Distinguish manual scroll from commanded scroll; do not remove sync |
| SN-10 | focused tests | single navigation and bounded multi-select cases | regression confidence | Operational gap: no replacement or in-flight double-navigation test | High | Confirmed | `src/App.test.tsx` Featured Deck case; `src/store/gameStore.test.ts:408-419`; `src/features/game/GameFlow.test.tsx` voting cases; focused run: 80/80 pass | Add red tests for both reported sequences |

## 4. Isolation and ordered change plan

1. **Lock the reported behavior with tests (SN-1, SN-2, SN-6, SN-7, SN-10).**
   - Store: with `impostorCount: 1`, select A then B and require `pendingVote` to equal `[B]`.
   - Component flow: require A to become `aria-pressed="false"` and B `"true"` after the second click in private and Group Vote.
   - Preserve the existing two-impostor test proving A+B accumulate and a third target does not silently displace either.
   - Browser: click Next twice while the first smooth scroll is active; observe mutations through scroll settlement and require the active/status sequence not to regress from Category Bomb to Forehead Charades.

2. **Isolate ballot replacement in transient state (SN-2-SN-5).** For a selected target, keep toggle-off. For a new target with a one-selection limit, return `[targetId]`. For a multi-selection limit, append below capacity and preserve the current set at capacity. Skip continues to replace the array with `null`, while any subsequent player click replaces Skip with an array. No domain, result, statistics, or persistence changes are required.

3. **Give carousel commands their own target (SN-6-SN-9).** Maintain a target index/ref that updates synchronously for button and keyboard commands. During programmatic smooth scrolling, do not publish intermediate nearest-card indices as settled selection. Reconcile when the target is reached or scrolling ends; clear the programmatic marker so later swipe/trackpad scrolls again drive the selected index. Keep clamping and all four active-index consumers together.

4. **Validate boundaries.** Run the focused store, GameFlow, App, and Home Playwright tests first, then lint/build and the full browser suite. Specifically verify rapid repeated arrows, keyboard arrows, manual drag/swipe, first/last disabled states, reduced motion, one- and two-impostor private ballots, Group Vote, Skip, confirmation, and refresh privacy.

**Compatibility and rollback.** Both changes are transient UI/controller behavior. There is no stored-data cleanup, schema migration, delayed job, external system, or compatibility alias. Each fix can be reverted independently. Roll back the carousel target/controller as one unit; reverting only its scroll suppression could reintroduce competing writers.

## 5. Improvements

Required decoupling: make “requested target” and “observed scroll position” explicit carousel states rather than allowing both event sources to overwrite one value without arbitration.

Optional evidence-backed enhancements:

- Show `Selected 1 of N` on multi-impostor ballots and explain when the maximum is reached.
- Disable unselected ballot tiles at multi-select capacity, while keeping selected tiles enabled for deselection; this avoids hover feedback for an ignored command.
- Extract ballot-array transition logic into a pure helper so one-target replacement, toggle, Skip, and capacity behavior are table-tested.
- Prefer a settled-scroll signal with a fallback timer if supported-browser `scrollend` coverage is insufficient.

## 6. Uncertainty and coverage boundary

- The requested replacement behavior is clear for the normal one-impostor case. Whether a new click at a multi-impostor capacity should replace the oldest selection, the most recent selection, or remain blocked is unspecified; this report preserves the existing bounded set and recommends explicit capacity feedback.
- Headless Chromium reproduced the carousel rollback as transient and ultimately recovered to Category Bomb. Whether the reporter's browser can remain on Forehead Charades after settlement is unverified; the competing-writer cause applies either way.
- Inspection covered the current source, directly connected tests/plans, focused runtime reproduction, and consumer searches for `castVote`, `pendingVote`, `recordVote`, `activeIndex`, `homeGames`, and carousel rail selectors. No additional dependency was found within the inspected scope.
