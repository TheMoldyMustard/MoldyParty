# Category Bomb category library and generator analysis

Date: 2026-12-18

## 1. Executive verdict

**Scope.** This report analyzes adding a Category Bomb category picker, a persistent add/manage flow, enabled-category toggles, random selection at round start, and a Category Bomb-specific AI prompt generator. The inspected comparison surfaces are the existing Category Bomb domain/store/setup/replay/statistics flow and the shared Impostor/Charades pack picker, pack database, manager, and AI helper.

**Owner and coupling.** Category Bomb is presently a bounded feature with one source-controlled prompt array owned by `src/domain/categoryBombCategories.ts`. Its domain accepts a prompt array, but the production store injects that fixed array once and uses it for initial rounds and replay. Impostor and Charades instead consume `WordPack` records from a shared Dexie repository and manager. Coupling is moderate: changing the prompt source is locally straightforward, but saved-session recovery, replay, setup drafts, category statistics, app navigation, and tests all depend on the current implicit global list.

**Verdict.** Add a separate `CategoryBombCategory` library and manager; do **not** extend `WordPack` or `PackGameId` for this feature. A Category Bomb category is itself the rule shown to players (for example, “Things found in a kitchen”), whereas a word-pack item is a hidden/guessable answer. Combining the schemas would produce misleading compatibility counts, parsing rules, and AI behavior.

**Recommended selection model.** Persist a global library containing built-in and custom categories plus their default enabled state. When a new saved session is created or its setup is edited, copy the enabled category objects into that session's setup as a **category-pool snapshot**. Each bomb randomly chooses from that snapshot; “New bomb” avoids the immediately previous category when at least two are enabled. Later library edits affect new setups, not an already-running or saved session, unless the user explicitly reopens setup and applies them. This gives stable offline replay and refresh recovery without making the store perform asynchronous database reads.

**Primary risks.** The current store constructor captures a fixed prompt list; persisted setup has no category pool; hydration guards reject unknown settings shapes; statistics render a humanized category ID instead of a stored label; and the app has no Category Bomb library route or import callback. These are migration and compatibility concerns, not reasons to reuse `WordPack`.

**AI direction.** Make the generator a **Party Brief → Playable Prompts** tool. It should ask for the group/context in a sentence or two rather than pretending a single topic word can yield a rich category library. Example input: “Filipino family reunion, ages 12–60, easy to medium, familiar everyday answers, a little pop culture.” Its output is a list of broad, structurally varied prompts with sample answers used for quality checking. This is materially different from Impostor's answer-plus-hints generation and Charades' tagged answer-card generation.

## 2. Feature anatomy

### Current Category Bomb flow

1. `CategoryBombSetupScreen` collects roster, layout-derived behavior, turn rules, timer, sound, and haptics. It has no category UI and calls `startSetup(...)` without a category selection (`src/features/category-bomb/CategoryBombSetupScreen.tsx:20-84`, `:90-142`).
2. `createCategoryBombStore` receives `categoryBombPrompts` as a constructor default. `startSetup` passes this captured array to `createCategoryBombRound`; `replay` passes the same array to `replayCategoryBombRound` (`src/store/categoryBombStore.ts:316-323`, `:349-394`).
3. The domain randomly selects one prompt. Replay filters out the current ID when more than one prompt exists (`src/domain/categoryBomb.ts:85-88`, `:183-210`, `:297-322`).
4. The round snapshots `categoryId` and `categoryLabel`, which are displayed during placement/ready, active play, and results (`src/domain/categoryBomb.ts:31-48`; `src/features/category-bomb/CategoryBombPlacementScreen.tsx:28-50`; `CategoryBombReadyScreen.tsx:10-18`; `CategoryBombActiveScreen.tsx:90`; `CategoryBombExplosionScreen.tsx:9-24`).
5. Completed-round statistics aggregate by `categoryId`. The statistics UI derives a label by replacing hyphens in that ID (`src/domain/categoryBombStats.ts:33-59`; `src/store/categoryBombStore.ts:277-313`; `src/features/category-bomb/CategoryBombSessionStatsTable.tsx:29-32`). Random or opaque custom IDs would therefore render poorly unless a label snapshot is added to the stats contract.
6. The entire active round and saved sessions are persisted under `moldyparty-category-bomb`, version 3. Hydration validates the exact settings/round shape and recovers elapsed rounds (`src/store/categoryBombStore.ts:159-205`, `:235-255`, `:419-490`).

### Existing Impostor/Charades comparison

- `LobbyScreen` and `CharadesSetupScreen` asynchronously load custom `WordPack` records from `packRepository`, combine them with built-ins, filter by game compatibility, and select a pack (`src/features/game/LobbyScreen.tsx:53-82`, `:97-125`; `src/features/charades/CharadesSetupScreen.tsx:39-78`, `:96-123`, `:162-167`).
- `PackManager` owns manual editing, JSON import/export, rename/delete, and the shared AI helper. `packDb.ts` persists `WordPack` objects in Dexie (`src/features/packs/PackManager.tsx:18-174`, `:185-267`; `src/features/packs/packDb.ts:4-55`).
- `AiPromptHelper` offers only Impostor and Charades and uses a topic plus item count; the corresponding prompt returns answer items, with hints for Impostor or categories/vibes for Charades (`src/features/packs/AiPromptHelper.tsx:19-90`; `src/features/packs/aiPrompt.ts:1-88`).
- The type boundary intentionally limits packs to `PackGameId = 'impostor' | 'charades'`, while Category Bomb exists only in `AppGameId` (`src/domain/types.ts:1-5`). Preserve that separation.

### Proposed user flow

1. Category Bomb setup gains a **Choose categories** section with checkbox tiles, enabled count, Select all, Clear, and a **Manage library** action. Starting requires at least one enabled category.
2. The library combines immutable built-in records with persistent custom records. Users can add a category directly, enable/disable entries, rename/delete custom entries, and optionally bulk import generated JSON.
3. Creating or updating a session snapshots the selected `{ id, label }` records into `CategoryBombSessionSetup.categoryPool` (or an equivalent versioned session field). The round continues to snapshot the chosen ID and label.
4. Initial round and replay sample only from that snapshot. Replay retains the current avoid-last behavior.
5. The library's enabled state becomes the default for the next new setup. Existing saved sessions retain their own snapshot until the user reapplies library choices from setup.

## 3. Cascade map

| Edge | Provider | Interface | Consumer / effect | Effect class | Risk | Confidence | Evidence | Disposition |
|---|---|---|---|---|---|---|---|---|
| E1 | Built-in prompt module | `categoryBombPrompts: CategoryBombPrompt[]` | Production store default; supplies every current category | Direct | Medium | Confirmed | `src/domain/categoryBombCategories.ts:1-27`; `src/store/categoryBombStore.ts:19`, `:321` | Keep as built-in seed data behind a library seam |
| E2 | Category Bomb setup UI | `startSetup(names, policy, bonus, timer)` | Store creates a session and its first round with no user-selected pool | Direct | High | Confirmed | `src/features/category-bomb/CategoryBombSetupScreen.tsx:47-84`; `src/store/categoryBombStore.ts:93` | Extend setup contract with a validated category-pool snapshot |
| E3 | Store constructor | Captured `prompts` array | Both initial round and replay | Direct/stateful | High | Confirmed | `src/store/categoryBombStore.ts:316-323`, `:362`, `:394` | Remove production reliance on a constructor-global pool; keep injection only as a test/default migration seam |
| E4 | Domain round factory | `createCategoryBombRound(settings, prompts, random)` | Chooses and snapshots a random category | Direct | Low | Confirmed | `src/domain/categoryBomb.ts:183-210` | Retain pure random selection; pass the session snapshot |
| E5 | Domain replay | `replayCategoryBombRound(round, prompts, random, now)` | New bomb avoids current category when possible | Direct | Low | Confirmed | `src/domain/categoryBomb.ts:297-322`; `src/domain/categoryBomb.test.ts:219-224` | Retain behavior using the session snapshot |
| E6 | Persisted session setup | Timer/pass/turn fields only | Refresh, continue-session, setup edit, recovery | Persisted/transitive | High | Confirmed | `src/store/categoryBombStore.ts:38-46`, `:242-255`, `:419-490`; `src/App.tsx:294-338` | Version and migrate setup to carry a valid pool; fall back to built-ins for legacy sessions |
| E7 | Round hydration guard | Exact `CategoryBombSettings` and category snapshots | Rejects malformed active rounds | Persisted | High | Confirmed | `src/store/categoryBombStore.ts:159-205` | Keep round snapshots backward compatible; validate new session pool separately |
| E8 | Category stats | `categoryStatsById` | Aggregation and session stats table | Stateful/transitive | Medium | Confirmed | `src/domain/categoryBombStats.ts:19`, `:58`; `src/store/categoryBombStore.ts:292-308`; `CategoryBombSessionStatsTable.tsx:29-32` | Persist label with category stat or resolve against a session-level ID→label snapshot |
| E9 | App local routing | Category Bomb sessions/setup branches | Navigation to setup and recovery; no manager branch | Direct | Medium | Confirmed | `src/App.tsx:294-339` | Add a Category Bomb library view and return path; preserve active-game recovery precedence |
| E10 | Shared word-pack database | `PackRepository<WordPack>` / Dexie `packs` table | Impostor and Charades custom content | External local-state boundary | High if reused | Confirmed | `src/features/packs/packDb.ts:4-55`; `src/domain/types.ts:16-33` | Do not coerce categories into `WordPack`; add a dedicated repository/table or dedicated local store |
| E11 | Shared pack manager | Manual/import/export/AI UI | Impostor/Charades navigation callbacks | Direct | Medium | Confirmed | `src/features/packs/PackManager.tsx:18-174`, `:185-267`; `src/App.tsx:263`, `:293` | Reuse interaction patterns or small generic controls, not the `WordPack` schema/manager wholesale |
| E12 | Existing AI prompt builder | `AiPackGame`, topic, item count | Generates answer-card JSON only | Direct/contract | High | Confirmed | `src/features/packs/aiPrompt.ts:1-88`; `AiPromptHelper.tsx:19-35` | Add a separate Category Bomb prompt builder and JSON parser/validator |
| E13 | Tests with injected prompts/random | Store constructor and pure domain seams | Deterministic selection/replay and broad setup calls | Compatibility | Medium | Confirmed | `src/domain/categoryBomb.test.ts:43`, `:219-224`; numerous `startSetup` calls in `src/store/categoryBombStore.test.ts` and Category Bomb component tests | Preserve defaults for existing callers, then add focused pool/library tests |
| E14 | Session manager and saved setup | Stored session record | Editing an existing session locks roster but restores rules | Stateful | Medium | Confirmed | `src/App.tsx:294-332`; `src/store/categoryBombStore.ts:53-67` | Restore the session pool in setup; do not silently replace it with current global toggles |
| E15 | Offline/local-only architecture | Browser storage, no backend | Categories and generated imports remain device-local | Operational | Low | Confirmed | `docs/feature-plans/2026-11-20-category-bomb.md:42`, `:120`; `packDb.ts:20-55` | Preserve offline operation and make storage failure visible |

## 4. Isolation and ordered implementation cuts

### Seam A — category contract and library (E1, E10, E12)

Define a Category Bomb-specific record, for example:

```ts
interface CategoryBombCategory {
  id: string
  label: string
  source: 'builtIn' | 'custom'
  enabled: boolean
  exampleAnswers?: string[]
  createdAt?: string
  updatedAt?: string
}
```

The minimum gameplay contract remains `{ id, label }`; metadata belongs to management/import quality, not the active round. Normalize labels by trimming/collapsing whitespace, enforce a practical display limit, reject case-insensitive duplicate labels, and require at least one enabled category before start. Built-ins should use stable IDs. Custom IDs should be stable UUIDs or normalized IDs with collision handling.

Use a dedicated repository. A new Dexie table in the existing database is reasonable if its schema version is bumped and upgrade behavior is tested; a separate small database is more isolated but adds another lifecycle. Either option must leave the existing `packs` table and `WordPack` compatibility untouched.

**Validation:** repository CRUD/toggle tests, duplicate/empty/length validation, built-in immutability, offline reload, and no change to existing pack tests. **Rollback:** hide the manager/picker and keep built-ins as the resolved pool; do not delete the new table so user content remains recoverable.

### Seam B — session snapshot and migration (E2, E3, E6, E7, E14)

Add the selected category pool to saved Category Bomb setup/session state and pass it explicitly into round creation/replay. A saved session must not depend on a live asynchronous repository read. Legacy version-3 sessions should migrate to the full built-in pool. If a newer saved pool is malformed or empty, preserve the session/statistics but require setup review or fall back with an explicit notice; do not blank the app shell.

Keep `categoryId` and `categoryLabel` in the active round so in-progress recovery remains self-contained. Ensure `editSetup`, `continueSession`, draft restoration, and “Review rules” retain the session pool.

**Validation:** version migration, corrupt/empty pool recovery, current-round recovery, session continuation after deleting a custom library entry, and setup draft restoration. **Rollback:** read the new field but ignore it and use the snapshotted built-in fallback; keep the migration additive.

### Seam C — setup picker and library navigation (E2, E9, E11)

Add a checkbox-based category section to Category Bomb setup rather than the single-choice radio picker used by Impostor. Show enabled count and prevent a zero-category start. “Manage library” opens a Category Bomb-specific manager and returns to setup without losing the roster/rules draft. Direct add should accept a playable phrase such as “Things found in a kitchen,” not require a pack name plus item editor.

**Validation:** keyboard and screen-reader checkbox behavior, select-all/clear, one-category play, custom add/rename/delete, route return preserving draft, and 20+ category responsive layout. **Rollback:** render the built-in pool as always enabled and remove the manager navigation.

### Seam D — random selection and statistics (E4, E5, E8)

Retain the pure `choosePrompt` behavior but source it from the session snapshot. The current uniform random selection and avoid-last replay are appropriate. Store a category label alongside aggregate stats (or retain a session ID→label map), because `categoryId.replaceAll('-', ' ')` is not a safe display contract for custom identifiers.

**Validation:** only enabled categories can be chosen; boundary random values are clamped; one enabled category can repeat; two or more avoid the immediately previous ID; renamed/deleted library records do not rewrite historical labels. **Rollback:** retain ID-based stats and built-in labels while disabling custom records with opaque IDs.

### Seam E — unique AI generation/import (E12, E15)

Create a separate `buildCategoryBombPrompt(brief, options)` and Category Bomb JSON parser. Recommended UI fields:

- **Party brief** (multiline): who is playing, culture/locale, interests, occasion, desired familiarity.
- **Prompt count** (for example 20–50).
- **Difficulty mix**: easy, mixed, spicy/hard.
- Optional **examples to remix**: two to five category prompts the group already likes.

Ask the model to return category prompts, not answers:

```json
{
  "libraryName": "Family Reunion Mix",
  "categories": [
    {
      "label": "Things found in a kitchen",
      "exampleAnswers": ["spoon", "rice cooker", "plate", "fridge", "pan"]
    }
  ]
}
```

The prompt should demand structural diversity across patterns such as “Things found in…,” “Things that…,” “Types of…,” “People who…,” “Words associated with…,” and culturally specific but broadly recognizable topics. Require at least five plausible example answers per category, no duplicate/near-duplicate labels, no categories that collapse to one famous answer, no private/sensitive disclosures, and no knowledge narrower than the requested difficulty. Examples are a breadth check and management preview; gameplay still self-moderates and does not validate answers against them.

This makes the feature unique: the AI acts as a **party-game curator** that balances breadth and variety for a described group, while Impostor and Charades act as **answer-card writers** from a topic. A single word may still be accepted, but the UI should explicitly invite a richer brief and provide a strong placeholder rather than implying that one word is ideal.

**Validation:** prompt snapshot tests, valid/invalid JSON imports, duplicate normalization, minimum breadth/examples, count bounds, and imported records initially enabled with a review step. **Rollback:** keep manual add/import available and hide only the AI helper; generated JSON remains portable.

## 5. Improvements

### Required decoupling

Separate the content contracts: `WordPack` remains answer-card data for Impostor/Charades, and `CategoryBombCategory` becomes prompt-library data for Category Bomb. The session owns a pool snapshot; the repository owns editable defaults. This prevents asynchronous storage and later edits from changing an active game.

### Optional evidence-backed enhancements

1. **Recent-history shuffle bag.** Avoid repeats across more than one bomb by persisting a remaining-category ID queue in the session, similar in spirit to the existing fair-cycle player queue. This matters once users enable a large library; immediate avoid-last alone can still repeat A–B–A frequently.
2. **Library filters/tags.** Add optional locale, difficulty, and vibe tags only after the base library works. The current prompt corpus already mixes broad nouns, locations, properties, and pop culture (`categoryBombCategories.ts:6-27`), so tags would make that balance visible rather than implicit.
3. **Pre-import review.** Show generated labels with sample answers and per-row enable/delete controls before saving. This addresses AI breadth quality without introducing an answer dictionary into gameplay.
4. **Historical label snapshots.** Store label in category statistics so renamed/deleted categories remain understandable; the current table's ID humanization is insufficient for custom IDs.
5. **Export/import a category library.** Reuse the pack manager's portable-JSON interaction pattern, but with a distinct schema/version marker to prevent accidental cross-import.

## 6. Uncertainty and coverage boundary

- No repository `AGENTS.md` was found in the inspected workspace. The TypeScript semantic language server was unavailable, so symbol relationships were verified through direct source reads and focused text searches rather than an LSP reference graph.
- Product choices still needed during design are the exact maximum label length, whether enabled state is global-only or additionally editable per saved session, and whether sample answers remain stored after import. The recommendation above assumes global defaults plus a per-session snapshot because that best matches existing saved-session recovery.
- Browser-level Dexie upgrade behavior for a new category table was not executed because this is an analysis-only task. It must be validated during implementation.
- Prompt quality, cultural fit, and practical category breadth require playtesting; static examples and AI self-checks reduce but do not eliminate that risk.
- Focused consumer searches covered Category Bomb prompt IDs/labels, setup/start/replay, persistence/hydration, category statistics, app navigation, the shared pack database/manager/parser/generator, and associated unit/E2E references. No additional dependency was found within the inspected scope.
