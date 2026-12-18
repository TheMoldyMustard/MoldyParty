import { describe, expect, it } from 'vitest'
import { buildCategoryBombAiPrompt, normalizeCategoryBombCategoryCount } from './categoryBombAiPrompt'

describe('Category Bomb AI prompt', () => {
  it('turns a party brief into structurally varied playable category prompts', () => {
    const prompt = buildCategoryBombAiPrompt('Filipino family reunion, ages 12–60', {
      categoryCount: 20,
      difficulty: 'mixed',
    })

    expect(prompt).toContain('party brief: Filipino family reunion, ages 12–60')
    expect(prompt).toContain('Generate exactly 20 playable Category Bomb categories')
    expect(prompt).toContain('"exampleAnswers"')
    expect(prompt).toContain('Things found in')
    expect(prompt).toContain('Reasons someone might')
    expect(prompt).not.toContain('exactly 5 different hints')
  })

  it('uses safe count bounds and a useful placeholder brief', () => {
    expect(normalizeCategoryBombCategoryCount(2)).toBe(5)
    expect(normalizeCategoryBombCategoryCount(200)).toBe(100)
    expect(buildCategoryBombAiPrompt('')).toContain('[DESCRIBE YOUR GROUP, OCCASION, AND INTERESTS]')
  })
})
