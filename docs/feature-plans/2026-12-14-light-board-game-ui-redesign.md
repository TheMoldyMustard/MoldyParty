# MoldyParty light board-game UI redesign

Status: implemented and verified

## Implementation progress

- [x] Goal 0 — Light-theme foundation and UI primitives
- [x] Goal 1 — Home and Featured Deck carousel
- [x] Goal 2 — Shared saved-session list
- [x] Goal 3 — Shared session statistics views
- [x] Goal 4 — Impostor setup
- [x] Goal 5 — Pack manager and AI prompt helper
- [x] Goal 6 — Shared pass-device mask
- [x] Goal 7 — Impostor role reveal
- [x] Goal 8 — Impostor discussion
- [x] Goal 9 — Impostor voting
- [x] Goal 10 — Outlier private guess
- [x] Goal 11 — Impostor results
- [x] Goal 12 — Forehead Charades setup
- [x] Goal 13 — Forehead Charades get-ready screen
- [x] Goal 14 — Forehead Charades active round
- [x] Goal 15 — Forehead Charades round summary
- [x] Goal 16 — Forehead Charades session summary
- [x] Goal 17 — Category Bomb setup
- [x] Goal 18 — Category Bomb placement
- [x] Goal 19 — Category Bomb ready screen
- [x] Goal 20 — Category Bomb active screen
- [x] Goal 21 — Category Bomb explosion/results
- [x] Goal 22 — Name Roulette
- [x] Goal 23 — Global overlays and PWA prompts
- [x] Goal 24 — Cross-screen consistency and accessibility audit

## 1. Decision summary and feature brief

Redesign the full MoldyParty interface around a cheerful, family-friendly tabletop-game aesthetic. Light mode is the default. The visual foundation is a soft butter-yellow canvas, dark warm-brown ink, white/cream surfaces, mustard-yellow brand accents, and a restrained secondary color for each game.

The home screen becomes a manual horizontal **Featured Deck** carousel: one large game card is in focus, the next card peeks into view, and users move it by swipe/drag, scroll controls, or keyboard. It never advances automatically. Card illustrations use physical game pieces and tabletop objects rather than emoji, abstract icons, or a cast of cartoon characters.

The brand mark becomes a friendly yellow mold blob inspired by the creator name “TheMoldyMustard.” It acts as a host in the logo, empty states, and occasional tips; mold is not the literal theme of every game.

Implementation follows the approved **foundation, then screen-by-screen** approach. Each numbered goal below is intended to be independently assignable and leave the app usable.

## 2. Intent, goals, non-goals, and anti-goals

### Intent

Make MoldyParty feel fun, bright, tactile, and welcoming to families and mixed-age groups while preserving its fast pass-the-device flows.

### Goals

- Replace the current dark-first visual language with a coherent light theme.
- Make the product feel like a shelf of modern board games, not a generic card-based web app.
- Give every screen an obvious primary action and strong legibility on a shared phone.
- Preserve accessible labels, 48px touch targets, keyboard use, reduced-motion behavior, safe areas, and privacy masks.
- Introduce semantic design tokens so a later dark theme can override values without rewriting components.
- Ship the redesign incrementally, one visible surface per goal wherever practical.

### Non-goals

- Implementing dark mode, a theme switcher, or system-theme detection now.
- Changing game rules, persistence schemas, state machines, session behavior, or offline support.
- Adding routes, a component library dependency, a font dependency, or a backend.
- Rewriting working device features such as tilt, haptics, audio, wake lock, or timers.
- Creating automatic carousel rotation.

### Anti-goals

- A childish preschool look, literal mold imagery everywhere, or gross textures.
- Yellow-on-white text, low-contrast pastel controls, or color-only selection states.
- Decorative motion that competes with gameplay or ignores reduced-motion preferences.
- A “big bang” stylesheet replacement that leaves all screens broken until the end.
- Restyling a screen while silently changing its interaction contract.

## 3. Constraints, permissions, and assumptions

- Product code is not authorized by this planning task; this document is the only change.
- The app remains React/TypeScript/Vite with local view state and the existing Zustand/Dexie boundaries (`src/App.tsx`, `src/store`, `src/features/packs/packDb.ts`).
- `src/styles.css` is currently the global owner for nearly every screen. The redesign should introduce semantic variables first and migrate selectors gradually rather than mechanically replacing every color at once.
- The existing system/rounded font stack remains. This avoids a new network or bundled font dependency.
- The mascot and game-piece illustrations should begin as compact local SVG/CSS assets. Asset polish can be improved later without changing layout contracts.
- Dark mode remains a later project. This plan prepares for it by using semantic tokens, but acceptance is based only on the light theme.
- Gameplay screens may use a strong game-specific colored panel for drama, but the page and navigation remain recognizably part of the light theme. Secret-role content may use a dark-brown curtain for privacy and contrast; it is an intentional component state, not a page theme.

## 4. Current-state evidence ledger

| Finding | Status | Evidence | Planning consequence |
|---|---|---|---|
| The current root theme is dark plum with cream, lime, coral, and plum variables. | Confirmed | `src/styles.css:2-13`, `body` at `src/styles.css:17-26` | Semantic light tokens must land before individual screens migrate. |
| Home renders four large stacked cards directly in the app shell. | Confirmed | `AppContent` home return in `src/App.tsx:217-273`; `.game-card` in `src/styles.css:58-93` | Home needs a structural carousel change, not only new colors. |
| Top-level navigation is local `AppView` state rather than routes. | Confirmed | `AppView` and `AppContent` in `src/App.tsx:27-277` | The redesign can preserve navigation and avoid router scope. |
| Session selection is shared across Impostor, Charades, and Category Bomb. | Confirmed | `SavedSessionManager` is consumed by `SessionManagerScreen`, `CharadesSessionManagerScreen`, and `CategoryBombSessionManagerScreen` | Redesigning the shared manager improves three flows in one goal. |
| Pass-device masking is shared by private voting and the Outlier guess. | Confirmed | `PassDeviceMask` consumers in `VotingScreen.tsx` and `OutlierGuessScreen.tsx` | Its privacy styling should be completed before its consumer screens. |
| Charades and Category Bomb use full-screen, interaction-specific gameplay surfaces. | Confirmed | `CharadesGame.tsx:46-49`; `CategoryBombGame.tsx:34-40` | Their active screens need dedicated goals after shared setup primitives stabilize. |
| The global stylesheet contains dedicated selectors for setup, private reveal, voting, sessions, Charades, Category Bomb, and Roulette. | Confirmed | Screen selector blocks throughout `src/styles.css:108-537` | A one-pass palette substitution would be risky and hard to verify. |
| Existing tests cover the app shell and each major game flow. | Confirmed | `src/App.test.tsx`; `GameFlow.test.tsx`; `CharadesFlow.test.tsx`; `CategoryBombFlow.test.tsx`; `RouletteScreen.test.tsx`; matching `e2e/*.spec.ts` | Each screen goal can preserve accessible names and run focused regression tests. |
| The current app mark is a lime rounded-square “M” rather than the agreed blob mascot. | Confirmed | `public/icons/moldy-mark.svg` | Mascot work includes the mark and app-icon family, but must preserve maskable-icon safety. |
| The worktree already contains an unrelated modified analysis document. | Confirmed | `git status --short` on 2026-12-14 | Implementation must not overwrite or include that unrelated change. |

## 5. Design options considered

### Option A — Foundation, then screen-by-screen (selected)

Introduce tokens and shared primitives first, redesign Home, then migrate one screen or tightly coupled screen state at a time. This minimizes rework and matches the requested goal-based workflow. The tradeoff is a temporary mix of old and new visuals during rollout.

### Option B — One complete game at a time

Finish Impostor, then Charades, Category Bomb, and Roulette. A whole game becomes coherent sooner, but shared controls discovered later can force earlier screens to be revisited.

### Option C — Most-visible screens first

Redesign Home, session selection, and all setup screens before gameplay. This improves first impressions quickly, but users encounter the old theme immediately after starting a game.

### Decision

Option A was selected because the user wants each step to become a separate implementation goal, and the repository centralizes visual behavior in shared selectors and shared screen components.

## 6. Visual and interaction system

### 6.1 Semantic light tokens

Goal 0 should define semantic variables rather than continuing to use game-specific color names as universal UI roles. Exact values may be tuned against contrast checks, but the intended starting family is:

- `--page-bg`: soft butter (`#fff6d8` family)
- `--surface`: warm near-white (`#fffdf5` family)
- `--surface-raised`: white/cream for cards and dialogs
- `--text`: warm charcoal-brown (`#2b271d` family)
- `--text-muted`: warm gray-brown
- `--brand`: mustard yellow (`#efbd18` family)
- `--brand-soft`: pale yellow selected/notice surface
- `--border`: warm brown at readable opacity
- `--focus`: deep blue or dark brown ring that remains visible on yellow and white
- `--danger`, `--success`, and `--info`: semantic states with text/background pairs
- game accents: Impostor green, Charades coral, Category Bomb orange/red, Roulette blue/purple

Components should consume roles such as `--surface` and `--text`, not light-mode literals. A future `[data-theme="dark"]` override is intentionally left unimplemented.

### 6.2 Shape, depth, and type

- Use rounded rectangles that resemble cards and tokens, but reduce the current “everything is a pill” effect.
- Use dark 2–3px outlines and small offset shadows on important cards to create a printed-piece feel.
- Reserve pill shapes for tags, status, and compact actions.
- Keep oversized headings on hero/results screens, with calmer heading sizes in forms and settings.
- Use weight, spacing, border, and iconography together; never depend on color alone.

### 6.3 Mascot

- A yellow irregular blob with a simple friendly face anchors the MoldyParty wordmark.
- It may appear in Home branding, empty session states, install/update prompts, and rare hints.
- It should not replace each game’s own illustration or appear on every panel.
- Update `moldy-mark.svg` and the install-icon family only after the mascot works at 32px and inside maskable safe areas.

### 6.4 Game-piece illustration language

- Impostor: mismatched pawns/tokens, with one subtly different piece.
- Forehead Charades: a card holder/headband, prompt card, or tilted card token.
- Category Bomb: a tactile timer/bomb token and passing arrow.
- Name Roulette: a wheel, pointer, and name tiles.
- Prefer local SVG/CSS artwork with a consistent outline and shadow system. Emoji are not primary card artwork because their appearance varies by platform.

### 6.5 Featured Deck carousel

- One focused card occupies most of the rail; the following card peeks in to communicate horizontal movement.
- Use native horizontal scrolling with CSS scroll snap. Do not autoplay or loop unexpectedly.
- Support touch swipe, trackpad/mouse scrolling, previous/next buttons, and keyboard navigation.
- Position dots indicate the active card and are not the only navigation method.
- Preserve each game’s accessible heading and explicit launch button. The whole visual card may be clickable only if nested interactive controls are avoided.
- Reduced-motion mode removes smooth animated transitions while preserving scrolling and focus movement.

## 7. End-to-end impact and consumer map

```text
Semantic tokens and primitives
├── App shell + Featured Deck Home
├── Shared session manager
│   ├── Impostor sessions + stats
│   ├── Charades sessions + stats
│   └── Category Bomb sessions + stats
├── Shared setup controls
│   ├── Impostor setup + pack manager
│   ├── Charades setup
│   └── Category Bomb setup
├── Shared private/overlay patterns
│   ├── Pass-device mask → Voting + Outlier guess
│   ├── Abort dialog → three games
│   └── Install/update prompts
└── Dedicated gameplay surfaces
    ├── Impostor phases
    ├── Charades phases
    ├── Category Bomb phases
    └── Name Roulette
```

No store, domain, database, or PWA contract should change. Test queries using roles and accessible names remain consumers of visible markup and must be preserved unless copy is deliberately approved as part of a screen goal.

## 8. Ordered screen-by-screen goals

Each goal includes its own focused tests and visual checks. A goal should not pre-style later screens beyond shared primitives it explicitly owns.

### Goal 0 — Light-theme foundation and UI primitives

**Owners:** `src/styles.css`, small reusable presentational components if duplication warrants them, mascot source assets under `public/icons` only after review.

- Add semantic light tokens, default page background, type scale, spacing, outlines, shadows, focus styles, buttons, panels, inputs, notices, dialogs, and reduced-motion behavior.
- Keep compatibility aliases for old variables until all consumers migrate.
- Build a small internal “UI states” development fixture only if it can remain outside production navigation; otherwise exercise primitives through existing screens.

**Done when:** primitives pass contrast/focus checks and old screens remain functional even if still visually mixed. Run `npm run lint`, `npm run test:run`, and `npm run build`.

### Goal 1 — Home and Featured Deck carousel

**Owners:** `src/App.tsx`, Home selectors in `src/styles.css`, Home expectations in `src/App.test.tsx`, Home paths in `e2e/*.spec.ts`.

- Replace stacked cards with the manual Featured Deck carousel.
- Add the blob wordmark and game-piece illustrations.
- Keep all four game launch actions and offline product copy.
- Add arrow controls, active position, scroll snap, keyboard behavior, peeking next card, and no autoplay.

**Done when:** every game opens from touch and keyboard; the next card peeks at 320px and desktop widths; no automatic movement occurs; offline Home still renders.

### Goal 2 — Shared saved-session list

**Owners:** `SavedSessionManager.tsx`, shared session selectors in `src/styles.css`, `SavedSessionManager.test.tsx`, session paths in `App.test.tsx`.

- Restyle create-session, empty, populated, actions, notices, and delete/rename dialogs as a tabletop score-sheet surface.
- Retain the same callbacks and game-specific labels.

**Done when:** Impostor, Charades, and Category Bomb all use the redesigned list without game-specific regressions.

### Goal 3 — Shared session statistics views

**Owners:** `SessionStatsTable.tsx`, `CharadesSessionStatsTable.tsx`, `CategoryBombSessionStatsTable.tsx`, `SavedSessionManager.tsx`, statistics selectors and flow tests.

- Give totals and tables a readable light scorecard treatment.
- Preserve horizontal overflow containment for wide tables and row-header semantics.

**Done when:** each game’s stats are readable at 320px without page-level horizontal overflow and remain accessible by table name.

### Goal 4 — Impostor setup

**Owners:** `LobbyScreen.tsx`, `PlayerEditor.tsx`, `CategoryPicker.tsx`, setup selectors, `GameFlow.test.tsx`, `App.test.tsx`.

- Restyle roster, category cards, grouped rules, switches, errors, and the start action.
- Use game-piece/tile styling for pack choices while preserving every rule and locked-roster behavior.

**Done when:** all settings remain operable; selected/disabled/error states are not color-only; long pack names and narrow widths remain stable.

### Goal 5 — Pack manager and AI prompt helper

**Owners:** `PackManager.tsx`, `AiPromptHelper.tsx`, pack selectors, their component tests.

- Redesign saved pack cards, editor/import forms, generated prompt, copy feedback, errors, and back navigation.
- Preserve import/export and the handoff back to setup.

**Done when:** create, edit, delete, import, export, and prompt-copy flows retain their existing behavior and accessible status messages.

### Goal 6 — Shared pass-device mask

**Owners:** `PassDeviceMask.tsx`, private-screen selectors, `GameFlow.test.tsx`.

- Turn the handoff into a clear face-down card moment using the light page and an opaque privacy surface.
- Preserve round labels, player name, primary action, and optional switch-to-group-vote action.

**Done when:** no secret information is visible beneath the mask and both Voting and Outlier flows consume the same redesigned component.

### Goal 7 — Impostor role reveal

**Owners:** `RoleRevealScreen.tsx`, reveal selectors, `GameFlow.test.tsx`, `e2e/game-flow.spec.ts`.

- Restyle the curtain and revealed role as two sides of a physical card.
- Preserve drag-up, keyboard reveal, focus-loss masking, pointer cancellation, role colors, and long-word wrapping.

**Done when:** all privacy invariants still pass and the screen works at 320px with large text.

### Goal 8 — Impostor discussion

**Owners:** `DiscussionScreen.tsx`, timer/discussion selectors, flow tests.

- Present the timer as a board-game timer tile and prompts as small hint cards.
- Make “Start voting” unmistakably primary while keeping the optional timer controls clear.

**Done when:** timed and untimed states preserve behavior, tab order, and reduced-motion expectations.

### Goal 9 — Impostor voting

**Owners:** `VotingScreen.tsx`, ballot selectors, flow tests.

- Style player choices as physical ballot tiles with clear selected, unselected, skip, and multi-select states.
- Preserve private handoffs and Group Vote behavior.

**Done when:** selection count and confirmation remain understandable without relying on color.

### Goal 10 — Outlier private guess

**Owners:** `OutlierGuessScreen.tsx`, guess/verdict selectors, flow tests.

- Redesign the guess card, input, validation, and verdict while retaining the shared privacy handoff.

**Done when:** keyboard entry, error/verdict states, and secret handling work unchanged.

### Goal 11 — Impostor results

**Owners:** `GameOverScreen.tsx`, result/role-roster selectors, flow and app tests.

- Present winners, roles, special outcomes, and replay/navigation actions as a celebratory score table using restrained confetti/token decoration.
- Avoid motion that obscures results.

**Done when:** all special-role outcomes remain readable, every role is exposed at the correct time, and actions return to the expected destination.

### Goal 12 — Forehead Charades setup

**Owners:** `CharadesSetupScreen.tsx`, shared setup selectors plus Charades selectors, `CharadesFlow.test.tsx`.

- Apply the light setup system to roster, mode, pack, timer, tilt, and device options.
- Keep warnings and legacy-tracking notices prominent but friendly.

**Done when:** every mode and device option preserves its current defaults and validation.

### Goal 13 — Forehead Charades get-ready screen

**Owners:** `GetReadyScreen.tsx`, get-ready selectors, `GetReadyScreen.test.tsx`, Charades flow tests.

- Treat the prompt as a large face-down card with clear player/device/orientation instructions.
- Preserve automatic countdown and device readiness behavior.

**Done when:** permission, unavailable-device, countdown, and exit states remain distinct and tested.

### Goal 14 — Forehead Charades active round

**Owners:** `ActiveRoundScreen.tsx`, active-round selectors, Charades flow/e2e tests.

- Redesign the prompt card, timer, correct/pass feedback, foul feedback, and exit action for fast landscape/portrait recognition.
- Favor legibility and device handling over decoration.

**Done when:** touch, tilt, keyboard fallback, audio/haptic feedback, and safe areas behave unchanged.

### Goal 15 — Forehead Charades round summary

**Owners:** `RoundSummaryScreen.tsx`, summary selectors, Charades flow tests.

- Present correct/pass results as a compact score sheet with obvious next-round and finish actions.

**Done when:** long item names wrap, result counts remain correct, and navigation is unchanged.

### Goal 16 — Forehead Charades session summary

**Owners:** `SessionSummaryScreen.tsx`, shared summary/stat selectors, Charades flow/e2e tests.

- Create the final session celebration and ranking/score treatment.

**Done when:** tracked and legacy sessions both render coherent summaries and return to sessions correctly.

### Goal 17 — Category Bomb setup

**Owners:** `CategoryBombSetupScreen.tsx`, setup/Bomb selectors, setup-flow tests.

- Apply the light setup system to players, turn policy, fuse range, bonus rules, display mode, notices, and validation.

**Done when:** all numeric edge cases, locked rosters, and mode explanations remain accurate.

### Goal 18 — Category Bomb placement

**Owners:** `CategoryBombPlacementScreen.tsx`, board/seat selectors, setup-flow tests.

- Recast the table as a light tabletop board with high-contrast player tokens and a clear placement arrow.

**Done when:** all supported player counts fit without clipped names and back/arm actions remain reachable.

### Goal 19 — Category Bomb ready screen

**Owners:** `CategoryBombReadyScreen.tsx`, pre-round/ready selectors, setup-flow tests.

- Show category and readiness as a prominent face-up card while keeping the board context visible.

**Done when:** category text wraps safely and arm/back behavior is unchanged.

### Goal 20 — Category Bomb active screen

**Owners:** `CategoryBombActiveScreen.tsx`, `CategoryBombTimer.tsx`, active board selectors, Bomb flow/timer/e2e tests.

- Preserve the full-screen game board but translate it into the light tabletop system.
- Keep the bomb button, active player, timer display variants, passing arrow, foul hold, awards, and safe areas extremely clear.

**Done when:** all display modes and player counts pass; timer and active-player information meet contrast requirements; no accidental page scroll appears.

### Goal 21 — Category Bomb explosion/results

**Owners:** `CategoryBombExplosionScreen.tsx`, explosion selectors, Bomb flow/e2e tests.

- Use a bold but family-friendly “exploded” token state and a compact completed-bomb summary.
- Keep replay, rules, and session-return actions clearly ranked.

**Done when:** timer/foul outcomes remain distinct and all navigation works unchanged.

### Goal 22 — Name Roulette

**Owners:** `RouletteScreen.tsx`, roulette selectors, `RouletteScreen.test.tsx`, `e2e/roulette.spec.ts`.

- Restyle setup, borrowed roster picker, wheel, pointer, empty state, spinning state, and winner card.
- Keep segment readability and animation behavior for large rosters.

**Done when:** manual names and borrowed rosters work, reduced motion is respected, and the winner remains deterministic under existing test seams.

### Goal 23 — Global overlays and PWA prompts

**Owners:** `AbortGameDialog.tsx`, `InstallPrompt.tsx`, `UpdatePrompt.tsx`, shared dialog/prompt selectors.

- Apply the blob host sparingly to install/update prompts and redesign destructive confirmation with clear consequence hierarchy.
- Preserve fixed safe-area positions and modal semantics.

**Done when:** confirm/cancel focus behavior, prompt dismissal, update action, and destructive emphasis remain accessible.

### Goal 24 — Cross-screen consistency and accessibility audit

**Owners:** all touched UI files and the existing test/e2e suites.

- Remove obsolete dark-theme literals and compatibility aliases only after searches show no consumers.
- Check 320px, 375px, 768px, and desktop widths; portrait and landscape where gameplay supports both.
- Audit contrast, focus order, target sizes, text zoom, reduced motion, safe areas, overflow, offline reload, and restored active games.
- Update PWA icons only after final mascot approval at small and maskable sizes.

**Done when:** lint, unit/component tests, build, and all Playwright suites pass; no old plum page surface remains unintentionally; no later screen needs a private copy of a shared primitive.

#### Goal 24 audit record

- Removed the old plum page/manifest colors and the temporary `--ink`, `--cream`, `--lime`, `--coral`, and `--plum` compatibility aliases after zero-consumer searches.
- Moved repeated success, warning, danger, game-art, and Roulette-wheel colors into semantic tokens. No old plum page-surface literal remains in application or icon sources.
- Replaced the legacy lettermark PWA artwork with the approved yellow mold-blob host. The maskable artwork stays inside the central safe region, and the 192px icon was visually reviewed at its native size.
- Added browser regressions for the light PWA metadata, visible carousel focus, 48px button targets, horizontal overflow, 320px/375px/768px/desktop layouts, and 200% text. Existing Category Bomb tests cover portrait and supported landscape gameplay; existing Charades and offline suites cover reduced motion, safe controls, reload, and restored games.
- Intentional exceptions: white text remains on destructive buttons and full-screen gameplay feedback flashes; the Charades portrait hint keeps a translucent black scrim for legibility over changing cards; arrows, plus/minus, pencil, table, and close glyphs remain functional controls rather than primary artwork; emoji occur only in Unicode-length regression data.

## 9. Verification matrix and acceptance criteria

| Area | Automated evidence | Manual evidence | Acceptance criteria |
|---|---|---|---|
| Foundation | Lint, build, existing component suite | Primitive states on light background | No regression before migrations; focus and disabled/error states remain visible. |
| Home carousel | `App.test.tsx`, offline and game-entry e2e | Touch, mouse/trackpad, keyboard at target widths | Manual only, peeking next card, no trapped focus, every game opens. |
| Shared sessions/stats | `SavedSessionManager.test.tsx`, `App.test.tsx`, flow e2e | Empty/populated/dialog/wide-table checks | Three games remain supported by the same component. |
| Impostor | `GameFlow.test.tsx`, `App.test.tsx`, `e2e/game-flow.spec.ts` | Privacy and 320px pass-device checks | No secret leak; full round remains playable. |
| Charades | `GetReadyScreen.test.tsx`, `CharadesFlow.test.tsx`, `e2e/charades-flow.spec.ts` | Portrait/landscape and device-state checks | Tilt/touch/device services are visually clear and behaviorally unchanged. |
| Category Bomb | setup/flow/timer component tests and `e2e/category-bomb.spec.ts` | Player-count, safe-area, and timer-mode checks | Board stays usable without scroll or clipped seats. |
| Roulette | `RouletteScreen.test.tsx`, `e2e/roulette.spec.ts` | Small/large roster wheel readability | Names, spin, winner, and roster borrowing remain intact. |
| Offline/PWA | `e2e/offline.spec.ts`, build | Install/update prompt and reload check | Active games recover and redesigned assets remain cacheable. |
| Whole app | Full test suite | Contrast, text zoom, reduced motion, 320/375/768/desktop | Light board-game language is consistent and accessible. |

## 10. Risks, rollout, rollback, cleanup, and unverified boundaries

### Highest-impact risks

1. **Global CSS coupling:** `src/styles.css` owns all themes and screens. Mitigation: token aliases, one surface per goal, focused screenshots/tests, and delayed cleanup.
2. **Temporary mixed theme:** incremental rollout shows new and old screens together. Mitigation: Goal 0 makes old screens functional on the light page; each subsequent goal is small and releasable.
3. **Gameplay contrast:** Category Bomb and Charades depend on immediate state recognition. Mitigation: semantic state colors, redundant labels/shapes, and dedicated active-screen goals.
4. **Carousel accessibility:** custom dragging can harm keyboard/focus behavior. Mitigation: native scrolling, scroll snap, explicit buttons, stable focus, and no autoplay.
5. **Asset inconsistency:** card art and mascot can drift between screens. Mitigation: one outline/shadow spec and shared local assets before duplication.

### Rollout

Merge and release goals sequentially. Goal 0 must land first; Goal 1 validates the public-facing direction. Thereafter, Goals 2–24 may be scheduled one at a time in order. A goal should include its focused tests and may ship independently.

### Rollback

Each goal should be a narrow UI-only change. Revert that goal without data cleanup because no domain or persistence schema changes are planned. Keep compatibility token aliases until Goal 24 to make partial rollback safe.

### Observability

The project intentionally has no remote telemetry. Use accessible status text, automated flows, build output, Playwright screenshots/traces on failure, and manual responsive QA as the evidence surface.

### Cleanup

- Remove raw dark palette values only after all matching selectors have migrated.
- Remove compatibility aliases in Goal 24, not earlier.
- Keep mockup files under `.superpowers/brainstorm/` out of product assets and version control.
- Preserve the unrelated modified `docs/feature-analysis/2026-11-14-forehead-charades-mobile-tilt.md` file untouched.

### Unverified boundaries

- Exact production hex values require contrast checks in the implemented browser; values in this document are direction-setting starting points.
- The final mascot silhouette and game-piece illustrations are not production assets yet.
- The preferred desktop carousel width and whether arrow controls overlay or sit below the rail need implementation-time responsive validation; behavior is fixed, placement is a builder call.
- No runtime screenshots of every existing screen were captured during planning. The screen inventory is based on source and tests, and Goal 24 is the explicit coverage backstop.
