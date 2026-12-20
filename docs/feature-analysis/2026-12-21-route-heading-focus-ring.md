# Route heading focus ring analysis

## 1. Executive verdict

**Scope.** This report analyzes the box that sometimes appears around heading text when MoldyParty opens or navigates to a session/setup route. The scope is route-level focus management, its visual result, and the accessibility contracts that constrain a change.

**Verdict.** The box is a browser focus indicator, not selected text. After persisted stores hydrate, `RouteFocusAndAnnouncement` finds the first `main h1`, adds `tabindex="-1"`, and focuses it on every pathname change. Chromium displays its native `auto 1px` outline when that programmatic focus is considered `:focus-visible`—confirmed for direct loads and keyboard navigation—but suppresses the outline after mouse navigation. That input-modality rule explains the intermittent appearance.

**Owner and coupling.** Ownership is concentrated in `src/routing/RouteFocusAndAnnouncement.tsx`, mounted by `AppShell`. Coupling is moderate because one effect also owns document titles and the polite route announcement, while all stable route screens implicitly supply its `main h1` target. No persisted data, store schema, or game state is involved.

**Recommendation.** Keep the route focus behavior for screen-reader and keyboard context, but give the focus target an explicit contract and intentional visual treatment. If the product decision is to show no ring on non-interactive route headings, suppress it only on that designated target; do not weaken the existing focus indicators on controls. Avoid removing the whole component or its `focus()` call as a visual fix.

## 2. Feature anatomy

1. `PersistHydrationGate` withholds routed content until four routing stores finish hydration (`src/App.tsx:479-484`; `src/routing/PersistHydrationGate.tsx:16-28`).
2. `RouteFocusAndAnnouncement` reads `location.pathname`, maps it to a non-sensitive label, updates `document.title`, focuses `document.querySelector('main h1')`, and renders a polite live-region announcement (`src/routing/RouteFocusAndAnnouncement.tsx:5-35`).
3. Focus is transient browser state only. The effect mutates the current heading's `tabIndex`; it does not write to React state, a store, storage, or an external system.
4. The browser decides whether programmatic focus matches `:focus-visible`. Runtime inspection found the focused heading and `tabindex="-1"` in all cases: direct Home and direct Impostor Sessions loads had `focus-visible: true` and `outline: auto 1px`; keyboard navigation did the same; mouse navigation had `focus-visible: false` and no outline.
5. The global CSS deliberately styles focus-visible buttons, links, inputs, selects, and textareas, but has no heading rule, so the focused `h1` falls back to the user-agent outline (`src/styles.css:63-66`). Roulette also focuses its heading locally, duplicating the route owner (`src/features/roulette/RouletteScreen.tsx:75-78,171-172`).

## 3. Cascade map

| ID | Provider | Interface | Consumer | Effect | Risk | Confidence | Evidence | Disposition |
|---|---|---|---|---|---|---|---|---|
| RF-1 | React Router | `useLocation().pathname` | `RouteFocusAndAnnouncement` | Runs metadata, announcement, and focus work on path changes | Medium | Confirmed | `RouteFocusAndAnnouncement.tsx:22-33`; `routes.ts:3-33` | Preserve trigger |
| RF-2 | `AppShell` | component mount after hydration | all stable routed screens | Makes route focus global rather than session-specific | Medium | Confirmed | `App.tsx:479-484` | Preserve placement |
| RF-3 | routed screen | implicit `main h1` DOM contract | route focus effect | First heading is mutated to `tabIndex=-1` and focused | High | Confirmed | `RouteFocusAndAnnouncement.tsx:28-31`; route headings in `App.tsx:119,165` and `SavedSessionManager.tsx:146,152` | Replace implicit selector with a designated target |
| RF-4 | browser focus heuristics | `:focus-visible` and user-agent outline | sighted user | Box appears after direct/keyboard entry but not mouse entry | High | Confirmed | Runtime Chromium probe described above; `styles.css:63-66` has no heading override | Add scoped, intentional presentation |
| RF-5 | focused heading | accessibility focus event | keyboard and assistive-technology users | Establishes context at the top of the new route | High | Confirmed | `RouteFocusAndAnnouncement.test.tsx:7-17`; `RouteFocusAndAnnouncement.tsx:28-32` | Do not remove without an equivalent |
| RF-6 | route label map | document title and live-region text | browser chrome and screen readers | Announces route without user-entered/session data | Medium | Confirmed | `RouteFocusAndAnnouncement.tsx:5-27,35` | Keep separate from visual styling |
| RF-7 | Roulette screen | local heading ref and mount effect | Roulette heading | Focuses the same target independently of route focus | Low | Confirmed | `RouletteScreen.tsx:75-78,171-172` | Consolidate under one owner when touching focus behavior |
| RF-8 | focused unit test | `toHaveFocus()` contract | regression suite | Prevents silently deleting route focus | Medium | Confirmed | `RouteFocusAndAnnouncement.test.tsx:7-15`; focused run: 1/1 passed | Extend with target/style and modality browser coverage |

## 4. Isolation and disassembly

1. **Define the seam (RF-3).** Mark the intended stable-route heading or main region with a dedicated attribute/class and query that instead of arbitrary `main h1`. **Validation:** every stable route has exactly one target; unknown and redirected routes focus the correct final target. **Rollback:** retain the current selector as a temporary fallback.
2. **Isolate presentation (RF-4, RF-5).** Choose either a deliberate heading focus style that does not resemble text selection, or a scoped `outline: none` only for the non-interactive designated route target. Preserve all control focus rules. **Validation:** direct load, Tab/Enter navigation, mouse navigation, Back/Forward, high-contrast/forced-colors, and mobile browser checks. **Rollback:** remove only the scoped target rule; focus behavior remains intact.
3. **Consolidate ownership (RF-1, RF-6, RF-7).** Keep route title, announcement, and focus independently testable; remove Roulette's duplicate initial heading focus only after route focus covers it. **Validation:** Roulette still starts at the heading, validation errors and winner results still receive their local focus. **Rollback:** restore its mount focus without changing route handling.
4. **Protect the contract (RF-8).** Retain the unit assertion for focus and add a Playwright assertion for the designated target plus direct/keyboard/mouse focus-visible behavior. No migration or persisted cleanup is required.

Removing only the focus call immediately removes the box but also removes navigation context for keyboard and assistive-technology users. Removing the entire component additionally regresses route titles and announcements. Neither cut affects saved sessions or game state; rollback is code/CSS-only.

## 5. Improvements

**Required decoupling:** replace the implicit first-heading query with an explicit route-focus target and scope its visual policy to that target.

Optional evidence-backed enhancements:

1. Split title/announcement and focus-target selection into small testable units so a visual adjustment cannot accidentally remove route metadata.
2. Use `focus({ preventScroll: true })` if runtime checks show route focus causing unwanted scroll jumps; Roulette already uses this option.
3. Add a forced-colors browser check before suppressing or restyling outlines.
4. Document whether route headings should show an intentional indicator; the current browser-dependent presentation has no product-level style contract.

## 6. Uncertainty and coverage boundary

- Runtime verification used the repository's installed headless Chromium. Safari, Firefox, installed-PWA mode, and device accessibility settings may render a different outline, although the focus trigger is shared.
- The report assumes the described box surrounds the route heading. A screenshot would be needed to distinguish a different element-specific focus ring if the observed box occurs elsewhere.
- Inspection covered route registration, hydration, stable screen headings, focus callers, CSS focus selectors, the routing design plan, focused unit coverage, and direct/mouse/keyboard runtime probes. No additional dependency was found within the inspected scope.
