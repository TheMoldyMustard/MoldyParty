# Impostor AI Hint Difficulty Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an accessible Easy/Normal/Hard hint-difficulty choice to the Impostor AI pack prompt helper.

**Architecture:** Extend the pure prompt builder with one optional, defaulted difficulty value, then bind an Impostor-only radio group to that option in the existing React helper. Keep difficulty copy in the prompt module and presentation state in the component.

**Tech Stack:** React 19, TypeScript, Vitest, Testing Library, CSS

**Spec:** `docs/superpowers/specs/2026-11-29-impostor-ai-hint-difficulty-design.md`

## Global Constraints

- `normal` is the default for existing callers.
- The difficulty selector is visible only for Impostor.
- Charades prompt output and controls remain unchanged.
- No new dependency or persistence is introduced.

## Review Focus

- An omitted difficulty must still produce the Normal rules.
- Switching to Charades must omit both the selector and Impostor difficulty instructions.
- Each radio choice must alter the prompt copied to the clipboard.
- Easy wording must not retain contradictory Normal/Hard restrictions.
- Hard hints must remain one-word values and avoid answer leakage.

---

### Task 1: Difficulty-aware Impostor prompt

**Files:**
- Modify: `src/features/packs/aiPrompt.ts`
- Test: `src/features/packs/aiPrompt.test.ts`

**Interfaces:**
- Consumes: existing `buildAiPackPrompt(topic, options)` callers.
- Produces: `ImpostorHintDifficulty = 'easy' | 'normal' | 'hard'` and `AiPackPromptOptions.impostorHintDifficulty?: ImpostorHintDifficulty`.

- [ ] **Step 1: Write failing prompt tests**

Add table-driven assertions that Easy includes strongly related/direct guidance, Normal remains the omitted-option default, Hard includes distant/ambiguous guidance, and Charades ignores the Impostor option.

- [ ] **Step 2: Run the focused tests and verify RED**

Run: `npm test -- --run src/features/packs/aiPrompt.test.ts`

Expected: failures because the option and variant wording do not exist.

- [ ] **Step 3: Implement the difficulty option and rule blocks**

Keep the shared JSON schema, one-word requirement, answer-leak protections, and final validation common. Select only the association-strength instructions by difficulty, defaulting to `normal`.

- [ ] **Step 4: Run the focused tests and verify GREEN**

Run: `npm test -- --run src/features/packs/aiPrompt.test.ts`

Expected: all prompt tests pass.

### Task 2: Accessible difficulty radio group

**Files:**
- Modify: `src/features/packs/AiPromptHelper.tsx`
- Modify: `src/features/packs/AiPromptHelper.test.tsx`
- Modify: `src/styles.css`

**Interfaces:**
- Consumes: `ImpostorHintDifficulty` and `buildAiPackPrompt` from Task 1.
- Produces: an Impostor-only radio group named `impostor-hint-difficulty`, defaulting to Normal.

- [ ] **Step 1: Write failing component tests**

Assert that Normal is checked initially, Easy and Hard can be selected and change copied prompt wording, and the group disappears after choosing Charades while the Henyo flow still copies its existing prompt.

- [ ] **Step 2: Run the focused tests and verify RED**

Run: `npm test -- --run src/features/packs/AiPromptHelper.test.tsx`

Expected: failures because the difficulty radios do not exist.

- [ ] **Step 3: Add state, radio markup, and scoped styling**

Render a fieldset with Easy, Normal, and Hard labels for Impostor only. Pass the selected value to the prompt builder, clear copied status on change, and add compact responsive styling under `.ai-helper`.

- [ ] **Step 4: Run focused tests and verify GREEN**

Run: `npm test -- --run src/features/packs/AiPromptHelper.test.tsx src/features/packs/aiPrompt.test.ts`

Expected: both test files pass.

### Task 3: Full verification

**Files:**
- Verify all modified files.

**Interfaces:**
- Consumes: completed Tasks 1 and 2.
- Produces: a verified build with no test or lint regression.

- [ ] **Step 1: Run the complete unit suite**

Run: `npm run test:run`

Expected: all tests pass.

- [ ] **Step 2: Run lint**

Run: `npm run lint`

Expected: zero lint errors.

- [ ] **Step 3: Run the production build**

Run: `npm run build`

Expected: TypeScript and Vite complete successfully.
