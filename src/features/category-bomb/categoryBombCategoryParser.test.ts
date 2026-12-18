import { describe, expect, it } from 'vitest'
import { parseCategoryBombLibraryJson } from './categoryBombCategoryParser'

describe('Category Bomb library parser', () => {
  it('normalizes a generated category library', () => {
    const result = parseCategoryBombLibraryJson(JSON.stringify({
      libraryName: ' Family Night ',
      categories: [{
        label: ' Things found in a kitchen ',
        exampleAnswers: ['Spoon', 'Plate', 'Pan', 'Fridge', 'Rice cooker'],
      }],
    }))

    expect(result).toEqual({
      ok: true,
      libraryName: 'Family Night',
      categories: [{
        label: 'Things found in a kitchen',
        exampleAnswers: ['Spoon', 'Plate', 'Pan', 'Fridge', 'Rice cooker'],
      }],
    })
  })

  it('rejects duplicate labels and categories without enough breadth examples', () => {
    const duplicate = parseCategoryBombLibraryJson(JSON.stringify({
      categories: [
        { label: 'Things that fly', exampleAnswers: ['Bird', 'Plane', 'Bee', 'Kite', 'Balloon'] },
        { label: ' things that fly ', exampleAnswers: ['Rocket', 'Bat', 'Drone', 'Cloud', 'Helicopter'] },
      ],
    }))
    expect(duplicate).toEqual({ ok: false, error: 'Category labels must be unique.' })

    const narrow = parseCategoryBombLibraryJson(JSON.stringify({
      categories: [{ label: 'Planets named Earth', exampleAnswers: ['Earth'] }],
    }))
    expect(narrow).toEqual({ ok: false, error: 'Category 1 needs at least 5 example answers.' })
  })
})
