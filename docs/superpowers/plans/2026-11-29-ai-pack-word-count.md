# AI Pack Word Count Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a validated word-count control to both AI pack formats while preserving their current defaults.

**Architecture:** Normalize counts at the pure prompt-builder boundary and keep separate editable strings for Impostor and Charades in the React helper. The component uses the same exported normalization function before blur/copy so displayed and generated values agree.

**Tech Stack:** React 19, TypeScript, Vitest, Testing Library

**Spec:** `docs/superpowers/specs/2026-11-29-ai-pack-word-count-design.md`

## Global Constraints

- Valid counts are whole numbers from 1 through 100.
- Defaults remain 25 for Impostor and 50 for Charades.
- Impostor and Charades retain separate temporary values.
- Existing callers without `itemCount` remain compatible.

## Review Focus

- Empty or non-finite values must not produce `NaN` in a prompt.
- Decimal values must normalize consistently in the UI and prompt builder.
- Counts below 1 and above 100 must clamp to the nearest boundary.
- Switching formats must not overwrite the other format's count.
- Existing difficulty and Henyo behavior must remain intact.

---

### Task 1: Count-aware prompt builder

**Files:**
- Modify: `src/features/packs/aiPrompt.ts`
- Test: `src/features/packs/aiPrompt.test.ts`

**Interfaces:**
- Produces: `normalizeAiPackItemCount(value: number | undefined, game: 'impostor' | 'charades'): number` and `AiPackPromptOptions.itemCount?: number`.
- Consumes: existing prompt options and 25/50 defaults.

- [ ] Write failing tests for custom counts, both defaults, rounding, invalid input, and 1/100 clamping.
- [ ] Run `npm test -- --run src/features/packs/aiPrompt.test.ts` and verify RED.
- [ ] Implement normalization and interpolate the result into both prompt branches.
- [ ] Run the focused test and verify GREEN.

### Task 2: Per-game word-count input

**Files:**
- Modify: `src/features/packs/AiPromptHelper.tsx`
- Modify: `src/features/packs/AiPromptHelper.test.tsx`

**Interfaces:**
- Consumes: `normalizeAiPackItemCount` and `AiPackPromptOptions.itemCount` from Task 1.
- Produces: a `Word count` number input with separate Impostor and Charades values.

- [ ] Write failing tests for 25/50 defaults, separate values after switching, custom copied counts, and normalization on blur/copy.
- [ ] Run `npm test -- --run src/features/packs/AiPromptHelper.test.tsx` and verify RED.
- [ ] Implement the controlled input and normalization behavior.
- [ ] Run both AI helper test files and verify GREEN.

### Task 3: Full verification

**Files:**
- Verify all modified files.

**Interfaces:**
- Consumes: completed Tasks 1 and 2.
- Produces: verified tests, lint, build, and final diff.

- [ ] Run `npm run test:run`.
- [ ] Run `npm run lint`.
- [ ] Run `npm run build`.
- [ ] Run `git diff --check` and review the scoped diff.
