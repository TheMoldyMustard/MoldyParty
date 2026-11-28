# AI Pack Word Count Design

## Intent

Let players choose how many words an AI-generated Impostor or Charades pack should contain instead of relying on fixed prompt counts.

## Goals

- Show one Word count number input for both AI helper game formats.
- Preserve the current defaults: 25 for Impostor and 50 for Charades.
- Remember separate temporary values while switching formats.
- Generate prompts with the selected count.
- Keep callers that omit a count backward compatible.

## Non-goals

- Persisting counts across page loads.
- Validating how many items an external AI actually returns.
- Changing imported pack validation.

## Constraints

- Counts are whole numbers from 1 through 100.
- Empty, non-finite, decimal, and out-of-range UI values are normalized before copying.
- The pure prompt builder also normalizes programmatic input so UI validation is not the only guard.

## Approaches

- **Selected: one visible input backed by separate per-game state.** The form stays compact while each format keeps its established default when players switch between them.
- **Considered: one shared count.** Simpler state, but a value suited to one format unexpectedly follows the player into the other.
- **Considered: presets only.** Easy to validate, but prevents players from requesting the exact pack size they want.

## Design

Add `itemCount?: number` to `AiPackPromptOptions`. `buildAiPackPrompt` normalizes it to an integer in the inclusive range 1–100, defaulting by game when omitted or invalid. Both prompt branches interpolate the normalized count.

`AiPromptHelper` stores the numeric input as text separately for Impostor and Charades so normal editing can temporarily produce an empty value. On blur or copy, it normalizes and writes the value back. Switching formats shows that format's last value. Tests cover defaults, custom counts, game switching, and invalid/boundary normalization.
