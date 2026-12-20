# Appearance Modes Implementation Plan

**Status:** Implemented; automated verification complete, final review pending

**Date:** 2026-12-20

**Feature:** Light, Coquette, and Dark appearance modes with a settings panel and title-screen three-way switch

## 1. Decision summary and feature brief

Implement one global, locally persisted appearance preference with the values `light`, `coquette`, and `dark`. Keep the existing light appearance as the default and visual regression baseline. Apply the selected appearance to every route and overlay by overriding the existing semantic CSS tokens at the document root. Add:

- a compact three-way selector in the top-right utility area of the title/home screen, ordered **Light → Coquette → Dark**, with Coquette in the middle and represented by a ribbon icon;
- a title-screen Settings button that opens an accessible modal settings panel;
- an Appearance section inside that panel using the same selection contract, with text labels and previews rather than icon-only choices;
- local persistence in the existing preferences store so both controls stay synchronized and the choice survives reloads and offline launches.

**Recommendation:** use document-level `data-theme` attributes plus semantic CSS custom-property overrides, with one shared `AppearanceSelector` component rendered in compact and full variants. Apply the stored value before React paints, then keep it synchronized from the preferences store. This fits the current architecture, minimizes component churn, and themes native controls, the page background, routes, dialogs, and PWA prompts consistently.

Coquette is defined for this plan as a pink, rose, cream, and soft-lilac visual treatment with a restrained ribbon motif. It changes presentation only: no game copy, rules, audio, haptics, data, navigation, or content differ by appearance.

## 2. Scope, non-goals, permissions, and assumptions

### In scope

- A typed `AppearanceMode = 'light' | 'coquette' | 'dark'` preference.
- Light as the default for first-time, invalid, missing, or unreadable persisted state.
- Global theme application for the title screen, every game route, all dialogs/overlays, forms, score tables, timers, and game-specific art that consumes CSS tokens.
- A compact, accessible title-screen three-way control with Coquette physically in the middle.
- A Settings modal launched from the title screen, with an Appearance section and synchronized full-size selector.
- A non-emoji ribbon SVG/CSS icon with accessible text supplied by the control.
- Theme-aware browser `theme-color` metadata at runtime and correct native-control `color-scheme`.
- Persistence migration, responsive behavior, accessibility, regression tests, and offline compatibility.

### Non-goals

- Automatic `prefers-color-scheme` selection or a fourth “System” option.
- User-authenticated or cloud-synced preferences.
- Per-game themes or independent color pickers.
- Changing game mechanics, navigation routes, saved sessions, packs, statistics, privacy masking, sound, haptics, or sensor behavior.
- Moving the existing per-game Sound/Haptics controls into Settings. They can be considered separately; this feature adds only the Appearance section.
- Rebranding install icons for every mode. The PWA manifest and install icons remain stable application identity assets.
- New animation beyond small existing-style interaction feedback; reduced-motion behavior remains authoritative.

### Permissions and privacy

- Appearance is a device/browser-local preference stored under the existing `moldyparty-preferences` local-storage record.
- No network request, permission prompt, analytics event, account data, or sensitive gameplay data is added.
- The preference must not be placed in URLs, consistent with the current privacy statement.

### Assumptions

- “Title screen” means the `/` home screen owned by `HomeScreen` in `src/App.tsx`.
- “Settings panel” means an accessible modal dialog opened from the home screen, not a new URL. This avoids adding a route for a small global preference and preserves the request for a panel.
- The quick selector and the settings selector are two views over the same preference; changing either updates the other immediately.
- Light must remain visually unchanged except for layout space needed by the new home utilities and replacement of raw colors with equivalent semantic tokens.
- Coquette’s “girly” direction is expressed through palette and ribbon decoration, not gendered copy or game behavior.

## 3. Current-state evidence ledger

| Status | Evidence | Consequence |
|---|---|---|
| Confirmed | `src/App.tsx:479-487`, `AppShell`, hard-codes `data-theme="light"` on `.theme-root`. | There is a theme hook but no selectable state; `AppShell` is the React integration point. |
| Confirmed | `src/styles.css:3-45` defines semantic page, surface, text, status, game, and wheel variables under `:root`; `body` consumes page tokens at `src/styles.css:50-59`. | Theme overrides belong on `document.documentElement`/`:root`, not solely on the descendant `.theme-root`, because `body` also needs them. |
| Confirmed | `src/styles.css:7` fixes `color-scheme: light`; inputs are themed through semantic variables at `src/styles.css:67-76`. | Dark mode must update native control color scheme as well as CSS colors. |
| Confirmed | `src/styles.css:56-57, 156, 170, 285, 287, 303-304, 406-414, 470, 537-577, 661, 693, 702-703, 738, 740` contains raw light-theme RGB/hex values outside the token block. | A theme audit/tokenization pass is required; token overrides alone would leave mismatched light artifacts in Dark and Coquette modes. |
| Confirmed | `src/store/preferencesStore.ts:5-49` owns persisted global preferences in local storage, currently version 2, with an explicit migration and fallback defaults. | Appearance should extend this store and bump its persistence version rather than introduce a second persistence mechanism. |
| Confirmed | `src/store/preferencesStore.ts:42-47` treats persisted data as untrusted partial state but currently validates only feedback booleans. | Migration must whitelist the three appearance strings and fall back to `light`. |
| Confirmed | `src/App.tsx:69-159`, `HomeScreen`, owns the title header; `src/styles.css:78-107` and the 560px rule at `src/styles.css:186-200` own its layout. | The quick selector and Settings trigger require coordinated component and 320px responsive changes here. |
| Confirmed | `src/routing/routes.ts:3-27` has no settings route, and `src/App.tsx:460-476` mounts all current routes. | A modal panel does not conflict with or require changes to URL contracts. |
| Confirmed | `src/main.tsx:1-10` mounts React immediately and has no pre-paint appearance initialization. | Persisted Dark/Coquette could flash Light unless initialization runs before `createRoot(...).render(...)`. |
| Confirmed | `src/routing/PersistHydrationGate.tsx:16-28` waits for supplied stores, while `src/App.tsx:54-60` supplies only app/game stores, not preferences. | Theme first paint cannot rely on the existing routing hydration gate alone. |
| Confirmed | `index.html:6` and `vite.config.ts:14-20` declare one light/yellow theme color; `e2e/design-audit.spec.ts:3-13` locks that contract. | Runtime metadata behavior must be added deliberately while leaving a deterministic light install-manifest fallback. |
| Confirmed | `src/App.test.tsx:52-60` asserts the light-only root contract. | This test must become a three-mode/default contract instead of being deleted without replacement. |
| Confirmed | `e2e/design-audit.spec.ts:15-58` verifies 320/375/768/1280 widths, 48px targets, focus visibility, overflow, and 200% text. | The new utilities and dialog must join these existing accessibility/responsiveness checks. |
| Confirmed | `docs/superpowers/plans/2026-12-14-light-board-game-ui-redesign.md:13-17, 35-48` intentionally deferred dark mode while establishing semantic tokens and requiring 48px targets, safe areas, focus, reduced motion, privacy masking, and offline preservation. | Those are intentional invariants; the new work should extend the prepared token architecture rather than replace it. |
| Confirmed | `README.md:132-144` describes React Router, Zustand/local persistence, offline operation, testing layers, and the rule that settings are absent from URLs. | The feature stays local/offline and adds no API, schema server, or URL consumer. |
| Inferred | Existing `.session-dialog` behavior/styles and the native-dialog pattern in `src/features/game/AbortGameDialog.tsx` can support a settings modal, but that component is danger/workflow-specific. | Reuse the dialog primitives and interaction pattern, not `AbortGameDialog` itself. |
| Inferred | Most component markup will not need per-theme branches because it already consumes semantic variables. | CSS token overrides are the lowest-risk implementation, subject to the raw-color audit above. |
| Unverified | Exact Dark and Coquette palette values have not been approved through visual review or measured across every state. | Palette approval and contrast validation are an explicit implementation checkpoint, not silently assumed. |
| Unverified | Browser UI treatment of dynamic `theme-color` varies across installed/standalone browsers. | Test supported Playwright/browser paths; keep manifest values deterministic and treat browser chrome behavior as progressive enhancement. |

## 4. End-to-end impact and consumer map

```text
Title quick selector ─┐
                     ├─> preferencesStore.appearance (validated + persisted)
Settings selector ───┘                    │
                                          ├─> documentElement[data-theme]
                                          ├─> documentElement color-scheme
                                          ├─> meta[name="theme-color"]
                                          └─> AppShell data-theme test/DOM hook
                                                       │
                                                       └─> styles.css semantic tokens
                                                            ├─ body/page background
                                                            ├─ home/title/carousel
                                                            ├─ all routed game screens
                                                            ├─ forms, tables, dialogs
                                                            ├─ PWA prompts/overlays
                                                            └─ game art/status colors
```

| Producer / owner | Contract change | Discovered consumers |
|---|---|---|
| `src/store/preferencesStore.ts` | Add validated `appearance` state and `setAppearance`; persist schema v3. | `AppearanceSelector`, appearance bootstrap/synchronizer, store tests; existing sound/haptics consumers remain unaffected. |
| New `src/theme/appearance.ts` | Export modes/metadata, safe persisted-value reader, document application function, and per-mode browser theme colors. | `src/main.tsx`, `AppShell`/theme synchronization tests, metadata tests. |
| New `src/components/AppearanceSelector.tsx` | Controlled `value`, `onChange`, and a `variant` of `compact` or `full`; expose a named radio group. | `HomeScreen` quick control and `SettingsPanel`; focused component tests. |
| New `src/components/SettingsPanel.tsx` | Controlled open/close dialog that reads/updates global appearance. | `HomeScreen`; keyboard/focus/dialog tests. |
| `src/App.tsx` `HomeScreen` | Add top-right utilities and modal state; replace fixed root theme with selected mode. | Home unit tests and home/design Playwright tests. |
| `src/styles.css` | Retain current `:root` light tokens; add `:root[data-theme='coquette']` and `:root[data-theme='dark']` overrides; tokenize raw colors; add selector/dialog/ribbon/responsive styles. | Every rendered route and overlay, including SVG elements using CSS variables. |
| `index.html` / `vite.config.ts` | Keep light values as no-JS/install fallback; runtime meta changes after bootstrap. | Browser/PWA chrome and `e2e/design-audit.spec.ts`. |

No HTTP API, event, background job, database/Dexie schema, authentication, authorization, audit, or server-side consumer exists for this preference.

## 5. Conflicts, invariants, risks, and design options

### Conflicts and avoidable friction

1. **Document background versus descendant theme hook.** `body` consumes root variables, so styling only `.theme-root[data-theme]` would leave the outer page in Light. Put the canonical attribute on `<html>` and mirror it on `.theme-root` only as a DOM/test hook.
2. **Persisted value versus first paint.** Preferences currently hydrate independently of the routing gate. Reading and applying the stored mode before React mount prevents a Light flash without blocking all routes on preference hydration.
3. **Raw light colors.** Several shadows, gradients, overlays, label strokes, and state surfaces bypass semantic variables. Each must become a semantic/decorative token or be documented as intentionally invariant after contrast review.
4. **Manifest versus runtime color.** A web manifest is static and cannot follow a per-user local preference. Keep its existing Light brand fallback, while updating the document `theme-color` dynamically for active-page browser chrome.
5. **Top-right space.** The current brand row already contains the mascot, large title, and Offline badge. Adding two controls inline can overflow at 320px and 200% text. Introduce a separate home utility row/area aligned top-right, allowed to wrap without covering or shrinking the title.
6. **“Three-way switch” semantics.** A checkbox/toggle cannot correctly represent three mutually exclusive values. Render a segmented radio group with three minimum-48px options; visual switch styling must preserve native accessible selection semantics.
7. **Decorative identity versus legibility.** Coquette needs recognizable personality without weakening focus, error, success, text, secret masking, or game-state distinctions. Use pink/rose/lilac palette and limited ribbon decoration while preserving semantic status roles.

### Intentional invariants

- Existing Light colors and layout remain the baseline.
- All three modes preserve 48px touch targets, keyboard operation, visible focus, safe areas, text zoom, reduced motion, and privacy masking.
- Danger, success, warning, focus, and game identity remain distinguishable and meet contrast requirements in every mode.
- Appearance changes never reset or mutate active rounds, sessions, drafts, packs, or statistics.
- The setting works offline and remains local to the browser profile.
- The ribbon is decorative/iconographic only; every control has a programmatic text label.

### Design options

#### Option A — Document-level semantic token overrides (recommended)

Set `data-theme` on `<html>`, keep Light tokens as the base, override token values for Coquette and Dark, and have components remain theme-agnostic.

- **Pros:** leverages the recent redesign, reaches `body` and native controls, minimal React branching, easy rollback, lowest bundle/dependency impact.
- **Cons:** requires a careful raw-color audit; extreme theme-specific structural art should remain restrained.

#### Option B — Theme classes only on `.theme-root`

Scope mode tokens to the React root.

- **Pros:** contains styling within the app subtree; simple component test hook.
- **Cons:** does not naturally theme `html`/`body`, browser color scheme, or portaled/native surfaces; invites duplicated page-background fixes. Rejected.

#### Option C — React context plus mode-specific component variants/CSS-in-JS

Pass theme through context and branch component markup or style objects.

- **Pros:** maximum per-component customization.
- **Cons:** duplicates an existing global preference/store, touches nearly every component, increases regression risk, and is unnecessary for appearance-only modes. Rejected.

## 6. Recommended architecture, data flow, security, and error behavior

### State and application

1. Add `appearance: AppearanceMode` and `setAppearance(mode)` to `PreferencesState`; default to `light`.
2. Bump persisted preferences from version 2 to version 3. In migration, accept only `light`, `coquette`, or `dark`; all other values become `light`. Preserve all existing preference fields.
3. In `src/theme/appearance.ts`, centralize:
   - the mode union and ordered option metadata (`light`, `coquette`, `dark`);
   - display labels and icon identifiers;
   - per-mode browser `theme-color` values;
   - safe parsing of the existing Zustand local-storage envelope;
   - `applyAppearanceToDocument(mode)`.
4. Before React renders in `src/main.tsx`, safely read and apply the persisted appearance. Then subscribe to `preferencesStore` changes so selection immediately updates `<html data-theme>`, `color-scheme`, and the existing theme-color meta tag.
5. `AppShell` reads the same preference and mirrors it to `.theme-root[data-theme]` for explicit DOM state and component tests; CSS theme ownership remains at `:root`.

### Controls and settings panel

- `AppearanceSelector` is controlled and renders a labeled `radiogroup`/radio inputs. DOM order is Light, Coquette, Dark.
- Compact mode uses sun/ribbon/moon artwork plus accessible labels; do not communicate selection by color alone.
- Full mode uses labeled options with short descriptions and miniature color previews.
- Both variants call the same store setter; no duplicated local selection state.
- `SettingsPanel` uses a native `<dialog>` following the repository’s established dialog behavior: focus moves inside on open, Escape and Cancel close it, backdrop dismissal is explicitly handled, background content is inert while open, and focus returns to the Settings trigger.
- Appearance changes apply live without closing the panel. Closing is not required to save because persistence is immediate.

### CSS/theme boundaries

- Preserve current root values as Light.
- Add complete Coquette and Dark token sets for page/surfaces/text/border/brand/link/focus/status/game/wheel colors.
- Add semantic tokens for currently raw decorations, such as page glows, elevated shadow, overlay/backdrop, curtain stripe, inverse text, wheel label stroke, and award scrim.
- Set `color-scheme: light` for Light and Coquette, `color-scheme: dark` for Dark.
- Keep game meanings stable: appearance may tune luminance/saturation, but bomb, charades, roulette, success, danger, and focus colors remain distinguishable.
- Coquette-only ribbon motifs should be CSS/SVG decoration attached to home/settings surfaces, hidden from assistive technology, non-interactive, non-blocking, and removable under forced-colors/high-contrast behavior where necessary.

### Security and failure behavior

- Treat local-storage content as untrusted: catch storage access/JSON failures and whitelist values.
- On missing/corrupt/unsupported state, render Light and allow the user to choose again; do not block application startup.
- If persistence writes fail (quota/privacy mode), keep the chosen appearance for the current in-memory session. No disruptive error is required for this noncritical preference.
- Never use stored strings as class names, selectors, HTML, URLs, or SVG markup without whitelist mapping.
- No external ribbon asset, font, telemetry, or network dependency is needed.

## 7. Contract, schema, migration, and compatibility changes

### Type and store contract

```ts
type AppearanceMode = 'light' | 'coquette' | 'dark'

interface PreferencesState {
  // existing fields unchanged
  appearance: AppearanceMode
  setAppearance: (appearance: AppearanceMode) => void
}
```

Persisted preference schema advances from version 2 to version 3. Version 1/2 records receive `appearance: 'light'`; valid future/current appearance strings survive hydration. Existing discussion, install-prompt, sound, and haptics values must be preserved.

### DOM/style contract

- `<html data-theme="light|coquette|dark">` is the canonical CSS and native-browser hook.
- `.theme-root[data-theme="light|coquette|dark"]` mirrors application state for test/debug visibility.
- The initial no-state/no-JS fallback remains Light.
- Existing semantic variable names remain compatible; new decorative variables supplement rather than rename them.

### Component contracts

- `AppearanceSelector` accepts a current value, change callback, and visual variant; it does not own persistence.
- `SettingsPanel` accepts open/close/trigger-focus behavior or owns only dialog visibility at the `HomeScreen` boundary; appearance itself remains store-owned.
- Existing route, game, store, session, Dexie, and device-service contracts are unchanged.

### Metadata compatibility

- `index.html` and the PWA manifest retain Light brand colors for pre-JavaScript/install fallback and existing install identity.
- The active document meta `theme-color` updates at runtime per mode.
- Offline startup uses only precached application code plus local storage; no new runtime asset request is introduced.

## 8. Ordered implementation phases with exact owners

### Phase 1 — Lock preference and migration behavior

**Owners:** `src/store/preferencesStore.ts`, `src/store/preferencesStore.test.ts`, new `src/theme/appearance.ts` and focused tests.

1. Define/export the appearance union, ordered modes, validators, and default.
2. Add store state/setter, bump persistence to v3, and migrate v1/v2/invalid/future-looking values safely.
3. Test default Light, valid round-trip for all modes, invalid fallback, storage exceptions, and preservation of existing fields.
4. Add safe stored-envelope reading and document-application helpers with unit coverage for root attribute, color scheme, and meta color.

### Phase 2 — Prevent first-paint mismatch and bind the app shell

**Owners:** `src/main.tsx`, `src/App.tsx`, `src/App.test.tsx`, `src/test/setup.ts` only if DOM cleanup support is needed.

1. Initialize the document theme before React render, then subscribe once to preference changes.
2. Replace `AppShell`’s hard-coded Light value with store state.
3. Ensure tests restore document attributes/meta between cases to avoid cross-test leakage.
4. Replace the light-only shell test with default, persisted, and live-switch contracts.

### Phase 3 — Build shared selector and accessible Settings panel

**Owners:** new `src/components/AppearanceSelector.tsx`, `src/components/AppearanceSelector.test.tsx`, `src/components/SettingsPanel.tsx`, `src/components/SettingsPanel.test.tsx`.

1. Implement one radio-group selector with compact/full variants and Light → Coquette → Dark DOM order.
2. Add local SVG/CSS sun, ribbon, and moon icons; mark decorative paths hidden and keep text labels in the accessibility tree.
3. Implement dialog lifecycle, focus entry/return, Escape/Cancel/backdrop behavior, inert background, and live selection.
4. Test pointer and keyboard selection, arrow-key behavior, accessible name/state, synchronized controlled updates, and dialog focus behavior.

### Phase 4 — Integrate title-screen utilities responsively

**Owners:** `src/App.tsx` `HomeScreen`, `src/App.test.tsx`, `src/styles.css`, `e2e/home.spec.ts`, `e2e/design-audit.spec.ts`.

1. Add a separate top-right home utility cluster containing the compact selector and Settings trigger.
2. Mount the panel at the home boundary and verify both selector instances reflect the same store state.
3. Add responsive rules for 320px, 375px, tablet, desktop, safe areas, and 200% text without horizontal overflow or overlap with the mascot/title/offline badge.
4. Preserve minimum 48px targets and visible focus for every segment and Settings/Close control.

### Phase 5 — Implement palettes and eliminate light-only literals

**Owner:** `src/styles.css`; component files only if a discovered inline color cannot consume a CSS token.

1. Freeze the current token values as the Light baseline.
2. Add complete Dark and Coquette overrides at `:root[data-theme=...]`.
3. Convert each raw color identified in the evidence search into an appropriate semantic/decorative token, preserving the exact Light value.
4. Add restrained Coquette ribbon/background details and Dark elevation treatments without changing layout or content.
5. Audit focus, text, muted text, links, selected states, status colors, disabled states, dialogs/backdrops, secret surfaces, active-game surfaces, SVG wheel labels, and PWA prompts in all modes.

### Phase 6 — Metadata, regression, and release verification

**Owners:** `index.html`, `vite.config.ts` only if comments/contracts require clarification, `e2e/design-audit.spec.ts`, relevant focused component tests, `README.md` privacy/behavior documentation if user-facing settings documentation is desired.

1. Keep Light manifest fallback assertions and add runtime meta assertions for all three selections.
2. Add reload persistence and offline reload coverage for a non-Light selection.
3. Exercise the title, Settings panel, one representative setup screen, one active-game screen, one result screen, and a global overlay under all modes; use token/contrast checks plus targeted screenshots only where they add regression value.
4. Run focused tests first, then lint, full unit tests, build, and full Playwright suite.
5. Perform a final raw-color search and explicitly document any intentional invariant literal.

## 9. Verification matrix and acceptance criteria

| Area | Verification | Acceptance criteria |
|---|---|---|
| Defaults/migration | Preferences unit tests with empty, v1, v2, v3, corrupt, and invalid states. | Light is default; all existing fields survive; only the three allowed modes hydrate. |
| First paint | Browser test seeds Dark/Coquette before navigation/reload and inspects the first app frame/document state. | No observable Light app frame precedes the saved appearance after JavaScript startup. |
| Synchronization | Component/App tests operate quick selector and panel selector in both directions. | Both controls immediately report the same selected mode. |
| Persistence | Playwright selects each non-Light mode, reloads, and starts from offline context/cache. | Mode survives reload and offline launch in the same browser profile. |
| Global reach | App/Playwright samples home, setup, active play, results, dialog, and PWA prompt. | Canonical document/root hooks show the selected mode and no sampled surface remains unintentionally Light. |
| Accessibility semantics | Testing Library queries the selector by radio group/options and the panel by dialog name. | Three named options, exactly one selected, Coquette second, full keyboard operation, Escape close, focus return. |
| Touch/zoom/responsiveness | Extend existing 320/375/768/1280 and 200% text audit. | No page-width overflow/overlap; all interactive targets are at least 48px high/wide where segmented geometry permits a 48px target box; controls remain reachable. |
| Contrast/state | Automated contrast helper on computed token pairs plus manual review of gradients/game art. | Normal text ≥ 4.5:1, large text and meaningful UI graphics ≥ 3:1; focus and state are not conveyed by color alone. |
| Light regression | Compare computed Light tokens and existing functional suites. | Existing Light values and game behavior remain unchanged except intentional home utility layout. |
| Dark mode | Visual/interaction audit of forms, dialogs, SVG labels, secrets, status, and active games. | No illegible text, light halo, invisible border, or incorrect native-control scheme. |
| Coquette mode | Same audit plus ribbon decoration review. | Clearly pink/rose/cream/lilac and ribbon-led, readable, non-obstructive, and behaviorally identical. |
| Metadata/PWA | Update design-audit Playwright test and inspect generated manifest. | Initial/manifest fallback remains Light; active-page theme-color follows current mode; build remains installable/offline. |
| Quality gates | `npm run lint`; `npm run test:run`; `npm run build`; `npm run e2e`. | All commands pass with no new warnings or flaky appearance leakage between tests. |

### Feature acceptance criteria

1. A first-time user sees the existing Light appearance.
2. The home screen exposes a top-right three-option control in the order Light, ribbon/Coquette, Dark.
3. A Settings button opens a named modal containing an Appearance section with the same three choices.
4. Selecting either control changes the whole application immediately and synchronizes the other control.
5. The chosen appearance survives reloads and offline reopening in the same browser profile.
6. Coquette is visibly pink/girly through palette and ribbon motifs; Dark is consistently dark; Light remains the current design.
7. No appearance changes game state, content, privacy, route, audio/haptic settings, saved data, or network behavior.
8. All three modes meet the repository’s focus, touch, text-zoom, reduced-motion, safe-area, responsive, and contrast requirements.

## 10. Rollout, rollback, observability, cleanup, and unverified boundaries

### Rollout

- Ship as one client release after all three palettes and both selectors pass the matrix; a partial release with stored values but incomplete token coverage is not acceptable.
- No backend migration or feature flag is required. Existing users migrate to Light automatically.
- Keep `AppearanceMode` values stable once released because they become persisted local contract values.

### Rollback

- Code rollback is safe: older version-2 clients ignore the extra serialized appearance field while retaining their supported state, and Light remains the static CSS/manifest fallback.
- If one non-Light palette has a release-blocking visual defect, map that persisted value to Light at validation/application time in an emergency patch rather than corrupting or deleting the preferences record.
- Do not clear local storage during rollback; that would remove unrelated user preferences.

### Observability

- There is no analytics/telemetry system in the discovered repository, and adding one is out of scope.
- Verification relies on deterministic unit/E2E assertions, DOM mode hooks, computed token checks, build output, and user-reported visual issues.
- Storage parse/write failures degrade to Light or current-session state and should not crash startup. Optional development-only logging may be used, but no user data should be emitted.

### Cleanup

- Remove the hard-coded `data-theme="light"` contract and replace its test.
- Remove or tokenize all avoidable light-only raw colors found by the final source search.
- Avoid temporary duplicate state or a second local-storage key.
- Update comments/docs that still claim Light is the only implemented appearance after verification.

### Unverified boundaries and explicit decisions

- **Palette approval:** exact Dark and Coquette color values require visual review and contrast measurement during Phase 5. The architecture does not depend on particular hex values.
- **Supported browser chrome:** dynamic `theme-color` behavior in installed PWAs varies by platform; the manifest stays Light as the documented fallback.
- **Forced-colors/high-contrast rendering:** inspect on an available supported browser; decorative ribbon/preview swatches may be suppressed while labels and selection state must remain usable.
- **Settings expansion:** this plan intentionally leaves Sound/Haptics where they are. Adding them to the new panel is a separate product decision because it changes existing settings discovery and test consumers.
- **Panel availability:** the trigger is planned for the home/title screen only. The appearance still applies globally; adding a persistent in-game Settings trigger could interfere with pass-the-device/privacy flows and is not authorized by this request.

## Self-review

- Consequential current-state claims above cite repository files/lines or are labeled Inferred/Unverified.
- The plan changes no route, server contract, game rule, database, permission, or external system.
- Producer-to-consumer flow covers persistence, first paint, DOM/CSS, controls, metadata, tests, offline use, and rollback.
- Light preservation, raw-color conflicts, title-screen space, three-state accessibility, and static-manifest limitations are explicitly addressed.
- Implementation tasks name exact file/symbol owners and contain testable completion conditions; no placeholder tasks remain.

