export type CategoryBombDifficulty = 'easy' | 'mixed' | 'hard'

export function normalizeCategoryBombCategoryCount(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) return 25
  return Math.min(100, Math.max(5, Math.round(value)))
}

export function buildCategoryBombAiPrompt(
  brief: string,
  options: { categoryCount?: number; difficulty?: CategoryBombDifficulty } = {},
): string {
  const normalizedBrief = brief.trim() || '[DESCRIBE YOUR GROUP, OCCASION, AND INTERESTS]'
  const count = normalizeCategoryBombCategoryCount(options.categoryCount)
  const difficulty = options.difficulty ?? 'mixed'
  const difficultyRule: Record<CategoryBombDifficulty, string> = {
    easy: 'Keep every category broad, familiar, and answerable without specialist knowledge.',
    mixed: 'Use mostly familiar categories with a few playful or moderately challenging categories.',
    hard: 'Use clever and challenging categories, but every category must still have many fair answers.',
  }

  return `Act as a party-game curator for MoldyParty Category Bomb.

Use this party brief: ${normalizedBrief}

Generate exactly ${count} playable Category Bomb categories. A category is the open-ended rule players see while rapidly naming valid answers. Do not generate secret answers, Charades cards, or Impostor hints.

Return only valid JSON with exactly this shape:
{
  "libraryName": "Short descriptive name",
  "categories": [
    {
      "label": "Things found in a kitchen",
      "exampleAnswers": ["spoon", "plate", "pan", "fridge", "rice cooker"]
    }
  ]
}

QUALITY RULES:
- ${difficultyRule[difficulty]}
- Every label must be a short, natural instruction that players can understand immediately.
- Every category must support many plausible answers. Include exactly 5 varied example answers as a breadth check, not as an exhaustive answer key.
- Match the culture, ages, interests, and occasion described in the party brief without relying on private or sensitive disclosures.
- Avoid categories with one famous answer, disputed boundaries, near-duplicate labels, or knowledge narrower than the requested difficulty.
- Vary the structures across the library. Include patterns such as “Things found in…”, “Things that…”, “Types of…”, “People who…”, “Words associated with…”, and “Reasons someone might…”.
- Do not make every category a variation of one keyword from the brief.

Before returning JSON, silently verify the category count, unique labels, structural variety, and five distinct examples per category.`
}
