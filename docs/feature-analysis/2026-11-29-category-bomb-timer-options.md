# Category Bomb timer options — feature isolation analysis

## 1. Executive verdict

**Scope assumption.** “Toggle a timer” means choosing whether the already-required bomb fuse is visible. The bomb always has a deadline and still explodes automatically. Model the choice as `hidden | number | circle | both`, where `hidden` preserves today’s game. The requested minimum/maximum is an inclusive whole-second fuse range sampled once whenever a bomb is armed; `60–120` can therefore produce any integer from 60 through 120. This range is separate from the existing optional 0.1-second **pass-time bonus** range.

**Owner and coupling.** The pure Category Bomb domain owns sampling and expiry; `categoryBombStore` owns saved setup, active-round recovery, and session compatibility; setup/active React screens own configuration and presentation. Coupling is **medium-high** because settings are copied through the app route draft and a versioned localStorage session registry, while active UI has tight responsive geometry.

**Verdict.** The feature is feasible without replacing the timer engine. Keep the absolute `deadlineMs` and existing 200 ms expiry reconciliation. Add persisted fuse-range and display settings, sample the configured range at arm/replay, and derive the visual countdown from `deadlineMs`, `startedAtMs`, and pass extensions. Main risks are silently dropping legacy sessions, confusing fuse range with pass-bonus range, leaking a timer in `hidden` mode, and overlapping the radial/name-only controls.

**Recommendation.** Use one setting `timerDisplay: 'hidden' | 'number' | 'circle' | 'both'` rather than a boolean plus partially valid display value. Add `fuseMinSeconds` and `fuseMaxSeconds` as integers. Migrate legacy records to `hidden` and the exact former player-count range (`20 + 3n` through `30 + 5n`) so existing saved sessions retain their behavior. Product must choose the allowed upper bound and defaults for newly created sessions before implementation; validation should otherwise require finite integers, minimum at least 1, and minimum no greater than maximum.

## 2. Feature anatomy

Current flow:

1. Setup builds `CategoryBombSettings`, validates it, and sends it through `startSetup`.
2. The store copies rules into both `CategoryBombSessionSetup` and the new round, then persists the registry under `moldyparty-category-bomb`.
3. `armCategoryBombRound` samples an inclusive player-count-derived duration and stores the wall-clock deadline and start time.
4. `CategoryBombActiveScreen` reconciles the clock every 200 ms plus focus, pageshow, and visibility events. It intentionally renders no timer.
5. Answer/foul commands reconcile expiry first. A pass may extend the deadline by the configured pass bonus; expiry wins exactly at the deadline.
6. Replay keeps settings, draws a new category, and arms a freshly sampled fuse. Hydration validates the persisted round and immediately reconciles an expired deadline.

The circular indicator is presentation state, not a second clock. Remaining milliseconds are `max(0, deadlineMs - now)`. Its fraction can use `remaining / (deadlineMs - startedAtMs)`; because pass bonuses extend `deadlineMs`, this denominator increases and the ring legitimately gains a small amount of progress when time is awarded. Number mode should show `ceil(remaining / 1000)` so it reaches zero only at actual expiry. In `both`, render one accessible timer containing the number and mark the decorative ring hidden from assistive technology.

## 3. Cascade map

| ID | Provider → interface → consumer | Effect | Risk | Confidence and evidence | Disposition |
|---|---|---|---|---|---|
| E1 | Setup UI → `CategoryBombSettings` → domain validation | Adds display and fuse-range controls; labels must distinguish “Fuse” from existing pass bonus “Minimum/Maximum seconds.” | Medium, direct | Confirmed: `src/features/category-bomb/CategoryBombSetupScreen.tsx:7-64,97-107`; `src/domain/categoryBomb.ts:19-25,131-151` | Extend props/state, validation, disabled/display behavior, and setup tests. |
| E2 | Domain settings → `normalizeSettings` → every round | New values must survive normalization rather than being discarded. | High, direct | Confirmed: `src/domain/categoryBomb.ts:93-107,167-195` | Copy all three new fields and test normalized output. |
| E3 | Fuse sampler → `armCategoryBombRound` → active deadline | Replaces the player-count formula with an inclusive configured integer range while retaining one sample per arm. | High, direct | Confirmed: `src/domain/categoryBomb.ts:67-70,154-158,214-231`; boundary tests at `src/domain/categoryBomb.test.ts:122-128` | Change sampler input to settings/range; retain clamped RNG and exact-deadline guards. |
| E4 | Answer rules → `deadlineMs` extension → displayed number/ring | Pass bonuses can increase visible remaining time and ring fraction. | Medium, transitive | Confirmed: `src/domain/categoryBomb.ts:246-266`; UI feedback at `src/features/category-bomb/CategoryBombActiveScreen.tsx:39-55,119` | Derive visuals from the live deadline; never run a separate decrementing counter. |
| E5 | Store API → `startSetup` → session setup and round | New settings must be accepted once and copied atomically to both saved setup and current round. | High, direct | Confirmed: `src/store/categoryBombStore.ts:31-36,66-87,310-340` | Replace positional growth with a timer-settings draft/object or extend the existing options object. |
| E6 | Persisted payload → merge/normalizers → sessions/current round | Missing new fields currently cannot be validated safely; careless validation can drop a legacy session or round. | High, stateful | Confirmed: `src/store/categoryBombStore.ts:102-176,197-215,377-445`; store version is 2 | Bump to v3; migrate session setup and nested round settings idempotently before validation. |
| E7 | App route draft → edit/review/continue → setup screen | Reviewing rules or continuing a completed session must repopulate timer choices. | High, direct | Confirmed: `src/App.tsx:29-34,95-104,179-198` | Extend `CategoryBombDraft`, copy from round/session, and pass initial props. |
| E8 | Absolute clock → active screen local display clock → timer UI | Existing interval only writes when expiry changes state, so visible countdown needs local render ticks without changing the domain clock. | High, async | Confirmed: `src/features/category-bomb/CategoryBombActiveScreen.tsx:57-78`; expiry transition at `src/domain/categoryBomb.ts:234-243` | Maintain local `now` from the same lifecycle callbacks; one interval/animation owner; clean up on unmount. |
| E9 | Timer component/CSS → radial and name-only active layouts | Number/ring/both must fit around category, bomb, arrow/seats, foul, abort, safe areas, and 320 px minimum width. | High, direct | Confirmed: `src/features/category-bomb/CategoryBombActiveScreen.tsx:82-120`; `src/styles.css:466-486`; Playwright geometry `e2e/category-bomb.spec.ts:104-144` | Add a reserved HUD slot or integrate the ring with the bomb; expand overlap/viewport assertions for all modes and layouts. |
| E10 | Display choice → accessible DOM → screen readers/tests | Hidden must expose no timer; number/both need one `role="timer"`; circle-only still needs a concise accessible remaining-time value. | Medium, direct | Confirmed current negative contract: `src/features/category-bomb/CategoryBombFlow.test.tsx:51-65`; `e2e/category-bomb.spec.ts:38-60` | Preserve negative tests for hidden; add role/name/value tests without per-200 ms live announcements. |
| E11 | Hydration/focus/pageshow → `syncCategoryBombClock` → stats/explosion | Display must never delay expiry, reroll duration, or double-count a terminal bomb after reload/backgrounding. | High, stateful/async | Confirmed: `src/store/categoryBombStore.ts:343-375,445`; recovery test `src/store/categoryBombStore.test.ts:81-96`; exact deadline test `src/domain/categoryBomb.test.ts:181-189` | Keep store/domain expiry as authority; add visible-timer recovery tests using the persisted deadline. |
| E12 | Documentation/home copy → user expectations | “Hidden fuse” and “never displayed” become conditional and current feature plans encode the old contract. | Low, operational | Confirmed: `src/App.tsx:245`; `README.md:3,42-50,86`; `docs/feature-plans/2026-11-20-category-bomb.md:28,115` | Update current product/QA docs after implementation; retain historical plans as historical unless repository convention says otherwise. |
| E13 | Deterministic injected RNG → tests/replay → sampled durations | Changing settings and call order can make deterministic tests select different player/category values. | Medium, transitive | Confirmed: injected random in `src/store/categoryBombStore.ts:278-283`; replay at `src/domain/categoryBomb.ts:281-306`; tests use fixed RNG throughout | Assert bounds and explicit samples; avoid adding extra RNG draws for display-only behavior. |

## 4. Isolation and ordered change plan

1. **Contract seam (E1–E3).** Add the timer display/range types and pure validation/sampling first. Preserve absolute-deadline, action-token, and exact-expiry behavior. Validate with domain boundary cases: equal endpoints, 60–120 inclusive, clamped RNG, invalid decimals/non-finite/reversed values, and one random draw. Rollback: retain the old sampler behind the unchanged arm transition until the contract passes.
2. **Persistence seam (E5–E7, E11).** Add fields to round settings, session setup, route drafts, normalizers, and v3 migration. For every legacy roster size `n`, synthesize `hidden`, `20 + 3n`, and `30 + 5n`. Validate active, exploded, setup-only, malformed-one-session, and expired-on-hydration fixtures. Rollback: v3 readers can ignore the new fields only if no v3 payload has shipped; after release, rollback must keep a tolerant reader to avoid deleting newer sessions.
3. **Setup seam (E1, E7).** Add a four-choice display control and clearly named **Fuse minimum seconds**/**Fuse maximum seconds** inputs. The range remains enabled even when display is hidden because it controls gameplay, not visibility. Validate create, review-rules, replay, continue, roster-locked setup, and error copy. Rollback: hide the new controls while retaining stored values and legacy defaults.
4. **Presentation seam (E4, E8–E10).** Introduce a focused timer display component fed only `display`, `deadlineMs`, `startedAtMs`, and current time. Keep expiry writes in the store. Validate number, circle, both, hidden, pass-extension gain, reduced motion, unmount cleanup, focus/background catch-up, and exact zero. Rollback: force `hidden` rendering without changing deadlines or saved settings.
5. **Responsive/offline/documentation seam (E9, E11–E13).** Extend unit, app, Playwright, and offline recovery journeys across radial/name-only and portrait/landscape. Update copy only after behavior passes. Rollback: preserve v3 migration and disable only visible rendering if layout defects emerge.

Compatibility requirements: legacy saved rounds retain the same current deadline; only future arms use migrated range settings. Existing timer/foul statistics and explosion reasons do not change. Pass-time bonus limits and 15-second cap remain independent. No telemetry, server, pack, or cross-game contract is involved.

## 5. Improvements

**Required decoupling.** Extract timer presentation from `CategoryBombActiveScreen`; that screen already owns answer lockout, foul-hold timers, award feedback, lifecycle listeners, radial/name-only rendering, and abort behavior. A display-only component lowers race and layout risk.

Optional evidence-backed enhancements:

1. Rename current pass bonus labels to **Pass bonus minimum/maximum** so two ranges cannot share the accessible names (E1).
2. Show the sampled fuse range in pre-round copy, but never the sampled exact value when display is `hidden` (E10).
3. Use a CSS/SVG ring with `prefers-reduced-motion` support and a discrete fallback; the app already has a reduced-motion branch for Category Bomb effects (`src/styles.css:492-495`).
4. Centralize inclusive integer-range sampling so the fuse and future ranges share the clamped-RNG boundary behavior without sharing domain semantics (E3, E13).

## 6. Uncertainty and coverage boundary

- The allowed fuse minimum/maximum and defaults for brand-new sessions are not specified. `60–120` is treated as an example, not a mandated default. This is the only product decision that materially affects validation and setup defaults.
- The desired ring placement is unspecified. Integrating it around the central bomb minimizes extra layout surface in radial mode, but name-only mode and the `both` option still require visual QA.
- Whether pass-time bonuses should visually restore ring progress is inferred from the existing deadline-extension semantics. Freezing the denominator would make the ring reach empty before the actual explosion and is not recommended.
- Analysis covered Category Bomb domain, store/persistence, app routing/drafts, setup/active UI, styles, unit/component/E2E/offline tests, README, QA, and existing feature plans. Generated output, dependencies, unrelated games, and runtime device testing were excluded. A final focused search of timer, deadline, settings, session setup, and hidden-fuse consumers found no additional dependency within the inspected scope.
