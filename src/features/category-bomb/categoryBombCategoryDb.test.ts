import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createCategoryBombCategoryRepository, type CategoryBombCategoryRepository } from './categoryBombCategoryDb'

describe('Category Bomb category repository', () => {
  let repository: CategoryBombCategoryRepository
  let databaseName: string

  beforeEach(() => {
    databaseName = `category-bomb-library-${crypto.randomUUID()}`
    repository = createCategoryBombCategoryRepository(databaseName)
  })

  afterEach(async () => {
    await Dexie.delete(databaseName)
  })

  it('seeds built-ins and persists their enabled state', async () => {
    const initial = await repository.list()
    expect(initial).toContainEqual(expect.objectContaining({ id: 'kitchen-things', label: 'Things in a kitchen', source: 'builtIn', enabled: true }))

    await repository.setEnabled('kitchen-things', false)

    expect(await repository.list()).toContainEqual(expect.objectContaining({ id: 'kitchen-things', enabled: false }))
  })

  it('adds, renames, toggles, and deletes a custom category', async () => {
    await repository.put({
      id: 'custom-family',
      label: 'Things grandparents say',
      source: 'custom',
      enabled: true,
      exampleAnswers: ['Eat more', 'Come home early', 'Save money', 'Call me', 'Bring an umbrella'],
    })
    await repository.rename('custom-family', 'Things relatives say')
    await repository.setEnabled('custom-family', false)
    expect(await repository.list()).toContainEqual(expect.objectContaining({ id: 'custom-family', label: 'Things relatives say', enabled: false }))

    await repository.delete('custom-family')
    expect((await repository.list()).some((category) => category.id === 'custom-family')).toBe(false)
  })

  it('rejects a custom label that duplicates a built-in before the first library read', async () => {
    await expect(repository.put({
      id: 'custom-animals',
      label: ' animals ',
      source: 'custom',
      enabled: true,
    })).rejects.toThrow('That category is already in your library.')
  })
})
