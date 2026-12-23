# Appearance Palette Retune Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the implemented Coquette palette with the approved Strawberry Pop direction and the implemented Dark palette with Warm Cocoa without changing Light or application behavior.

**Architecture:** Keep the existing document-level `data-theme` architecture and retune semantic custom properties in `src/styles.css`. Add shared semantic heading and home-card visual tokens so components consume palette roles rather than theme-specific literals; update the centralized runtime browser theme colors in `src/theme/appearance.ts`.

**Tech Stack:** React 19, TypeScript 6, CSS custom properties, Vitest, Playwright

**Spec:** `docs/superpowers/specs/2026-12-20-appearance-palette-retune-design.md`

## Global Constraints

- Execute on a branch containing `f41bd38` and `a5ae720` (the appearance implementation); the current local `main` was three commits behind `origin/main` when this plan was written.
- Preserve Light appearance exactly.
- Do not change layout, copy, ribbon decoration, controls, gameplay, persistence, routes, or the persisted `light | coquette | dark` values.
- Put theme-specific color literals only in the root theme token blocks or `APPEARANCE_THEME_COLORS`; consuming selectors use semantic variables.
- Normal text/action contrast remains at least 4.5:1; focus and selected-control contrast remains at least 3:1.
- Coquette remains `color-scheme: light`; Dark remains `color-scheme: dark`.
- Add no dependency.

## Review Focus

- A persisted Coquette or Dark preference must still apply before the first React frame; the existing first-paint reload assertion in `e2e/design-audit.spec.ts` remains green.
- Danger, success, warning, informational, game-control, and foul combinations must retain their semantic identity and required contrast; the existing all-palette contrast audit owns this check.
- Dark Henyo controls must remain readable after the game colors are muted; the existing rendered Dark Henyo test owns this check.
- Home cards must keep distinct game identities while using the approved theme border/shadow treatment; Task 2 adds rendered-style assertions.
- Browser chrome must follow the new Coquette and Dark colors while the static manifest stays Light; Task 1 covers runtime metadata and retains the PWA fallback test.

---

### Task 1: Core Coquette and Dark palette contracts

**Files:**
- Modify: `src/theme/appearance.test.ts`
- Modify: `src/theme/appearance.ts`
- Modify: `src/styles.css`
- Modify: `e2e/design-audit.spec.ts`

**Interfaces:**
- Consumes: existing `AppearanceMode`, `APPEARANCE_THEME_COLORS`, `applyAppearanceToDocument`, and root `data-theme` selectors.
- Produces: `--heading`, updated Coquette/Dark core semantic tokens, Coquette browser color `#e02748`, and Dark browser color `#211b19`.

- [ ] **Step 1: Update the document-integration unit test with the approved runtime theme colors**

In `src/theme/appearance.test.ts`, change only the Coquette and Dark cases in the `applies %s to the document and browser theme color` table:

```ts
['coquette', 'light', '#e02748'],
['dark', 'dark', '#211b19'],
```

- [ ] **Step 2: Extend the Playwright palette contract with exact core anchors**

In `appearance controls apply and persist Coquette and Dark palettes`, assert these computed properties in this order:

```ts
// Coquette
['--page-bg', '--surface', '--surface-raised', '--text', '--text-muted', '--heading', '--brand', '--border']
// => ['#ffeef2', '#fff9fa', '#fffdf8', '#3e252b', '#79515a', '#d51f3f', '#e02748', '#c64a61']

// Dark
['--page-bg', '--surface', '--surface-raised', '--text', '--text-muted', '--heading', '--brand', '--border']
// => ['#211b19', '#2d2622', '#372f2a', '#eee4d9', '#b9aba1', '#e2ae8c', '#dca684', '#77645a']
```

Also change the runtime meta expectations to `#e02748` for Coquette and `#211b19` for Dark. Do not change the Light manifest assertions.

- [ ] **Step 3: Run the focused tests and verify the new contract fails**

Run:

```bash
npm run test:run -- src/theme/appearance.test.ts
npm run build
npx playwright test e2e/design-audit.spec.ts --project=desktop-chromium --grep "appearance controls apply"
```

Expected: the unit test fails on Coquette metadata, and Playwright fails on the old Coquette/Dark token values.

- [ ] **Step 4: Update centralized runtime browser colors**

In `src/theme/appearance.ts`, set:

```ts
coquette: '#e02748',
dark: '#211b19',
```

Keep Light at `#efbd18` and keep all parsing/application behavior unchanged.

- [ ] **Step 5: Add the shared heading token and approved core palette anchors**

In `src/styles.css`:

- Add `--heading: var(--text)` to the base `:root` so Light is unchanged.
- Set `--heading` and the exact core anchors from Step 2 in each updated theme block.
- Set Coquette `--brand-foreground: #ffffff` and Dark `--brand-foreground: #271d18`.
- Set Coquette `--link: #b91534`, `--focus: #7d1932`, and `--brand-soft: #ffd4de`.
- Set Dark `--link: #e2ae8c`, `--focus: #e3bf90`, and `--brand-soft: #4a382e`.
- Add `h1, h2 { color: var(--heading); }`; leave more-specific semantic/status color rules authoritative.

- [ ] **Step 6: Run the focused tests and verify they pass**

Run the three commands from Step 3.

Expected: all focused tests pass; the static manifest remains Light.

- [ ] **Step 7: Commit the core palette contract**

```bash
git add src/theme/appearance.test.ts src/theme/appearance.ts src/styles.css e2e/design-audit.spec.ts
git commit -m "style: retune core appearance palettes"
```

### Task 2: Game-card, game-color, and semantic-state tuning

**Files:**
- Modify: `src/styles.css`
- Modify: `e2e/design-audit.spec.ts`

**Interfaces:**
- Consumes: Task 1 core tokens and existing `.game-card`, `.game-card__art`, status, wheel, Henyo, Category Bomb, modal, and overlay selectors.
- Produces: `--game-card-border-width`, `--game-card-border`, `--game-card-shadow`, and complete updated Coquette/Dark game, status, and decorative token sets.

- [ ] **Step 1: Add rendered home-card style assertions**

Add a Playwright test named `Coquette and Dark home cards use the approved visual treatment`. For each mode, select the mode, evaluate the first visible `.game-card`, and assert:

```ts
// Coquette
{
  borderTopWidth: '2px',
  borderTopColor: 'rgb(198, 74, 97)',
  boxShadow: 'rgb(237, 178, 188) 3px 4px 0px 0px',
}

// Dark
{
  borderTopWidth: '2px',
  borderTopColor: 'rgb(119, 100, 90)',
  boxShadow: 'rgba(0, 0, 0, 0.2) 0px 4px 10px 0px',
}
```

Also assert the Impostor art background is `rgb(169, 214, 101)` in Coquette and `rgb(146, 169, 108)` in Dark.

- [ ] **Step 2: Run the new rendered-style test and verify it fails**

Run:

```bash
npm run build
npx playwright test e2e/design-audit.spec.ts --project=desktop-chromium --grep "approved visual treatment"
```

Expected: FAIL because the current cards use the old text-colored 3px border/heavy shadow and old game colors.

- [ ] **Step 3: Tokenize the home-card visual treatment**

In base `:root`, add defaults matching the unchanged Light card:

```css
--game-card-border-width: 3px;
--game-card-border: var(--text);
--game-card-shadow: 7px 8px 0 var(--text);
```

Override them in Coquette and Dark:

```css
/* Coquette */
--game-card-border-width: 2px;
--game-card-border: #c64a61;
--game-card-shadow: 3px 4px 0 #edb2bc;

/* Dark */
--game-card-border-width: 2px;
--game-card-border: #77645a;
--game-card-shadow: 0 4px 10px rgb(0 0 0 / 20%);
```

Change `.game-card` to consume these three variables. Do not add `[data-theme] .game-card` selectors.

- [ ] **Step 4: Retune the game identity tokens**

Set these exact strong/soft anchors, retaining the existing token names:

| Token | Coquette | Dark |
|---|---|---|
| `--game-impostor` | `#a9d665` | `#92a96c` |
| `--game-charades` | `#e96f91` | `#c47d72` |
| `--game-category-bomb` | `#e66b55` | `#bd704f` |
| `--game-roulette` | `#9278cf` | `#8279a5` |
| `--game-charades-soft` | `#ff8fa6` | `#5d3937` |
| `--game-category-bomb-soft` | `#ffad83` | `#5e3e2f` |
| `--game-roulette-soft` | `#a991dd` | `#3d3953` |

Retune `--wheel-1` through `--wheel-8` from these same hue families: Coquette stays lively but not all-pink; Dark uses the same hues mixed toward cocoa surfaces. Keep every adjacent wheel segment visibly distinct.

- [ ] **Step 5: Retune decorative tokens without changing semantic status roles**

Keep the existing danger, success, warning, and informational token values when they pass the existing contrast test; their distinct non-theme hues communicate state and should not become strawberry or cocoa. Replace the neutral/decorative values below so ambient styling follows the approved palettes:

| Token | Coquette | Dark |
|---|---|---|
| `--page-glow-primary` | `rgb(224 39 72 / 24%)` | `rgb(220 166 132 / 10%)` |
| `--page-glow-secondary` | `rgb(169 145 221 / 18%)` | `rgb(146 169 108 / 8%)` |
| `--shadow-accent` | `#b44c68` | `#120e0c` |
| `--card-accent-secondary` | `#ffc6d2` | `#5a3b32` |
| `--brand-pattern` | `rgb(224 39 72 / 12%)` | `rgb(220 166 132 / 8%)` |
| `--brand-pattern-soft` | `rgb(224 39 72 / 9%)` | `rgb(220 166 132 / 6%)` |
| `--curtain-highlight` | `#f18aa3` | `#b98464` |
| `--outline-muted` | `rgb(62 37 43 / 50%)` | `rgb(238 228 217 / 40%)` |
| `--unavailable-bg` | `#fff3f6` | `#3b312c` |
| `--pass-glow` | `rgb(233 111 145 / 16%)` | `rgb(196 125 114 / 12%)` |
| `--correct-glow` | `rgb(169 214 101 / 20%)` | `rgb(146 169 108 / 14%)` |
| `--award-backdrop` | `rgb(255 238 242 / 90%)` | `rgb(33 27 25 / 91%)` |
| `--wheel-label-stroke` | `rgb(255 255 255 / 70%)` | `rgb(33 27 25 / 78%)` |

Retain black-alpha modal, toast, portrait-backdrop, and pointer-shadow behavior. If an existing semantic status token fails the established threshold after the surface changes, alter only that token within its current hue family until the test passes; do not change a core anchor or card value locked by Tasks 1–2.

- [ ] **Step 6: Run focused appearance and contrast verification**

Run:

```bash
npm run build
npx playwright test e2e/design-audit.spec.ts --project=desktop-chromium
```

Expected: all design-audit tests pass, including metadata, exact palette anchors, home-card styles, all semantic contrast checks, first-paint persistence, forced colors, mobile targets, and 200% text.

- [ ] **Step 7: Inspect representative screens in both modes**

At desktop and 320px widths, inspect Home, Settings, one Impostor setup/session screen, one Charades active/control screen, Category Bomb setup and active controls, and Roulette setup/wheel. Confirm no old pink/plum neutral surface remains in Dark, Coquette headings/actions read as strawberry red, cards retain distinct identities, and text/status meanings remain clear.

- [ ] **Step 8: Run the full project gates**

Run:

```bash
npm run lint
npm run test:run
npm run build
npm run e2e
```

Expected: every command exits 0 with no new warning or appearance leakage between tests.

- [ ] **Step 9: Commit the completed palette retune**

```bash
git add src/styles.css e2e/design-audit.spec.ts
git commit -m "style: finish coquette and dark palette retune"
```


