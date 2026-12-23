# Category Bomb QA — 2026-11-20 (updated 2026-12-23)

## Automated release evidence

- Vitest: 45 files / 455 tests passed.
- ESLint: passed without warnings.
- TypeScript + production PWA build: passed.
- Playwright: 22 focused desktop and Pixel 7 Chromium checks cover 2-, 4-, 8-, and 12-player Radial play; 13- and 50-player Name-only play; hidden expiry; number/circular timer display; replay; guaranteed Category Shuffle; session statistics; maximum-length names; and 80-character shuffled categories in portrait and landscape. The combined Category Bomb and offline suites passed 28 checks, including changing a category before an offline reload, restoring it, and changing again after recovery.
- Category Shuffle unit/component coverage verifies Off consumes no extra random draw; 1% and 99% Chance boundaries; bonus → Chaos player → trigger → category draw order; rejected actions consuming no randomness; Every pass selection; strict submitted-pool and two-category invariants; isolated malformed-session hydration; v4-to-v5 and impossible-round recovery; returned-category statistics; library-navigation draft restoration; and a stable, pre-mounted category-change live region.
- Responsive geometry assertions cover 390×844 portrait and 667×375 landscape. They verify that twelve 24-character tags and 80-character shuffled category labels remain visible without covering the category, bomb, timer, Abort, or Foul controls in both Radial and Name-only play; that all controls remain inside the viewport; and that the arrow extends visibly beyond the center bomb.
- The responsive Playwright journey captures `category-bomb-390x844.png`, `category-bomb-667x375.png`, and `category-bomb-name-only-667x375.png` in its test output. These were inspected on 2026-11-20; the controls were reachable and the long-name layouts were readable without overlap.

## Physical-device release matrix

Physical checks cannot be truthfully completed in this development environment. They remain a pre-merge/release gate rather than being represented as passed.

| Device path | Status | Checks still required |
| --- | --- | --- |
| iOS Safari | Pending | Portrait/landscape reach, hold cancellation, audio under mute, vibration behavior, wake lock fallback |
| Installed iOS PWA | Pending | Offline launch/recovery, orientation change, safe areas, audio unlock |
| Android Chrome | Pending | Portrait/landscape reach, hold cancellation, vibration, wake lock, rapid taps |
| Installed Android PWA | Pending | Offline launch/recovery, app resume after deadline, wake lock reacquisition |

Do not treat this branch as release-approved until the pending rows have dated device results.
