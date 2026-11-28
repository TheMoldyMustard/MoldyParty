# Impostor AI Hint Difficulty Design

## Intent

Let a player choose how closely AI-generated Impostor hints relate to their answers so generated packs can suit casual or challenging groups.

## Goals

- Show Easy, Normal, and Hard choices when the AI helper targets Impostor.
- Keep Normal as the default and preserve the current prompt's indirect-hint behavior.
- Make each choice produce materially different hint guidance in the copied AI prompt.
- Leave every Charades prompt and control unchanged.

## Non-goals

- Scoring or validating generated hints after import.
- Persisting the difficulty choice between visits.
- Adding a remote AI integration.

## Constraints

- The AI helper remains a local prompt generator.
- The selector must use an accessible radio group and disappear for Charades.
- Existing callers that omit difficulty continue to receive Normal behavior.

## Approaches

- **Selected: inline radio group backed by one prompt option.** All three choices remain visible, the selected level is explicit, and the prompt builder remains the single source of generation rules.
- **Considered: select menu.** More compact, but it hides the available choices and is less useful for a three-item decision.
- **Considered: three separate prompt builders.** It would duplicate most of the Impostor prompt and make later rule changes easy to apply inconsistently.

## Design

Add an `impostorHintDifficulty` option with `easy`, `normal`, and `hard` values to `buildAiPackPrompt`. Normal remains the default. The Impostor prompt receives difficulty-specific wording: Easy asks for direct, strongly related clues; Normal keeps indirect but useful lateral associations; Hard asks for distant, ambiguous associations shared by several answers.

`AiPromptHelper` owns the temporary selection state and renders an Impostor-only radio fieldset. Changing the selection clears the copied status, and copying uses the selected difficulty. Unit tests cover all prompt variants and the helper's default, selection, copy, and Charades visibility behavior.
