# Appearance Palette Retune Design

**Date:** 2026-12-20

## Intent

Retune the implemented Coquette and Dark appearances. Coquette currently feels bland and monochrome while its shell conflicts with the colorful game cards. Dark currently feels visually harsh. The selected direction gives Coquette a strawberry-red hierarchy and turns Dark into a warm, low-glare cocoa palette.

## Goals

- Coquette uses a blush base, warm dark body text, strawberry-red headings and actions, and distinct game colors.
- Coquette home game cards use slim cherry borders and soft blush shadows.
- Dark uses brown-black page backgrounds, cocoa surfaces, parchment text, apricot headings/actions, softer borders, and muted-but-distinct game colors.
- Both modes retain accessible text, focus, action, and status contrast.
- All routes and overlays receive the palette through shared semantic tokens.

## Non-goals

- No changes to Light appearance.
- No layout, copy, ribbon-motif, control, gameplay, persistence, or navigation changes.
- No per-screen or per-game theme variants.
- No new dependencies.

## Selected palette anchors

| Role | Coquette — Strawberry Pop | Dark — Warm Cocoa |
|---|---|---|
| Page | `#ffeef2` | `#211b19` |
| Surface | `#fff9fa` | `#2d2622` |
| Raised surface | `#fffdf8` | `#372f2a` |
| Body text | `#3e252b` | `#eee4d9` |
| Muted text | `#79515a` | `#b9aba1` |
| Heading/accent | `#d51f3f` | `#e2ae8c` |
| Primary action | `#e02748` | `#dca684` |
| Border | `#c64a61` | `#77645a` |
| Primary foreground | `#ffffff` | `#271d18` |
| Browser theme color | `#e02748` | `#211b19` |

Coquette game cards keep lively green, pink, violet, and warm-orange identities. Their border is `2px #c64a61` with a `3px 4px 0 #edb2bc` shadow. Dark game identities use muted olive, terracotta, burnt orange, and dusty violet so they remain distinguishable without appearing luminous.

## Constraints

- Preserve existing semantic meanings for danger, success, warning, informational, focus, game-control, and foul colors.
- Normal text and action foregrounds must retain at least 4.5:1 contrast; focus and selected-control indicators must retain at least 3:1.
- Keep `color-scheme: light` for Coquette and `color-scheme: dark` for Dark.
- Continue applying themes before React paints and persisting the same `light | coquette | dark` values.
- Use global semantic tokens. Component selectors may consume new shared tokens, but must not contain theme-specific color literals.

## Approaches

1. **Global semantic-token retune — selected.** Update the theme token sets and central browser metadata. Add only the shared heading and home-card visual tokens needed to express the approved mockups. This keeps all screens cohesive and maintainable.
2. **Targeted component overrides — rejected.** Per-screen theme rules would offer more local control but would recreate the inconsistency that prompted this change and increase future maintenance.

## Verification

- Lock core palette anchors and runtime browser theme colors in automated tests.
- Verify rendered home card border, shadow, and game-art colors in both modes.
- Re-run existing contrast checks for text, selected controls, status colors, primary actions, Category Bomb controls, and Dark Henyo controls.
- Run unit, lint, build, and all Playwright suites, then inspect representative home, Settings, Impostor, Charades, Category Bomb, and Roulette screens in both updated modes.


