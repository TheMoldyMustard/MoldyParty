import { describe, expect, it } from 'vitest'
import { buildAiPackPrompt, normalizeAiPackItemCount } from './aiPrompt'

describe('normalizeAiPackItemCount', () => {
  it.each([
    [undefined, 'impostor', 25],
    [undefined, 'charades', 50],
    [Number.NaN, 'impostor', 25],
    [Number.POSITIVE_INFINITY, 'charades', 50],
    [0, 'impostor', 1],
    [-20, 'charades', 1],
    [101, 'impostor', 100],
    [12.6, 'charades', 13],
  ] as const)('normalizes %s for %s to %s', (value, game, expected) => {
    expect(normalizeAiPackItemCount(value, game)).toBe(expected)
  })
})

describe('buildAiPackPrompt', () => {
  it('keeps the existing Impostor prompt as the default', () => {
    const prompt = buildAiPackPrompt('Space')

    expect(prompt).toContain('MoldyParty Impostor word pack about Space')
    expect(prompt).toContain('Generate 25 unique items.')
    expect(prompt).toContain('exactly 5 different hints')
    expect(prompt).toContain('indirect but useful lateral association')
    expect(prompt).toContain('If a fan could confidently guess the word from the hint alone')
    expect(prompt).toContain('Better hints for Minecraft: ["Creation", "Patience", "Journey", "Discovery", "Night"]')
  })

  it.each([
    ['easy', 'strongly related to the answer and immediately understandable'],
    ['normal', 'indirect but useful lateral association'],
    ['hard', 'distant, ambiguous association that plausibly fits several answers'],
  ] as const)('builds an %s Impostor prompt with matching hint guidance', (difficulty, expectedGuidance) => {
    const prompt = buildAiPackPrompt('Space', { game: 'impostor', impostorHintDifficulty: difficulty })

    expect(prompt).toContain(expectedGuidance)
  })

  it('builds a 50-item tagged Charades prompt without requiring hints', () => {
    const prompt = buildAiPackPrompt('Pinoy Party', { game: 'charades', mode: 'classic' })

    expect(prompt).toContain('MoldyParty Forehead Charades word pack about Pinoy Party')
    expect(prompt).toContain('Generate exactly 50 unique items.')
    expect(prompt).toContain('"category": "food"')
    expect(prompt).toContain('"vibes": ["casual", "pop-culture-local"]')
    expect(prompt).not.toContain('exactly 5 different hints')
  })

  it.each([
    ['impostor', 12, 'Generate 12 unique items.'],
    ['charades', 73, 'Generate exactly 73 unique items.'],
  ] as const)('uses a custom item count for %s prompts', (game, itemCount, expectedText) => {
    const prompt = buildAiPackPrompt('Custom Count', { game, itemCount })

    expect(prompt).toContain(expectedText)
  })

  it('asks Henyo generation for concrete category-anchored nouns', () => {
    const prompt = buildAiPackPrompt('Philippines', {
      game: 'charades',
      mode: 'henyo',
      impostorHintDifficulty: 'hard',
    })

    expect(prompt).toContain('concrete nouns suitable for Pinoy Henyo')
    expect(prompt).toContain('person, place, object, animal, food, pop-culture, other')
    expect(prompt).not.toContain('distant, ambiguous association')
  })
})
