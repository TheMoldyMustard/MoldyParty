import Dexie, { type Table } from 'dexie'
import { builtInCategoryBombCategories, type CategoryBombCategory } from '../../domain/categoryBombCategories'

class CategoryBombCategoryDatabase extends Dexie {
  categories!: Table<CategoryBombCategory, string>

  constructor(name: string) {
    super(name)
    this.version(1).stores({ categories: 'id, label, source, enabled, updatedAt' })
  }
}

export interface CategoryBombCategoryRepository {
  list(): Promise<CategoryBombCategory[]>
  put(category: CategoryBombCategory): Promise<void>
  setEnabled(id: string, enabled: boolean): Promise<void>
  rename(id: string, label: string): Promise<void>
  delete(id: string): Promise<void>
}

export function createCategoryBombCategoryRepository(name = 'moldyparty-category-bomb-library'): CategoryBombCategoryRepository {
  const database = new CategoryBombCategoryDatabase(name)

  async function ensureBuiltIns() {
    const existingIds = new Set((await database.categories.bulkGet(builtInCategoryBombCategories.map((category) => category.id)))
      .flatMap((category) => category ? [category.id] : []))
    const missing = builtInCategoryBombCategories.filter((category) => !existingIds.has(category.id))
    if (missing.length > 0) await database.categories.bulkPut(missing)
  }

  return {
    async list() {
      await ensureBuiltIns()
      return database.categories.orderBy('label').toArray()
    },
    async put(category) {
      await ensureBuiltIns()
      const label = category.label.trim().replace(/\s+/g, ' ')
      if (!label) throw new Error('The category needs a label.')
      if ([...label].length > 80) throw new Error('Category labels must be 80 characters or fewer.')
      const duplicate = await database.categories.filter((saved) => saved.id !== category.id && saved.label.toLocaleLowerCase() === label.toLocaleLowerCase()).first()
      if (duplicate) throw new Error('That category is already in your library.')
      const now = new Date().toISOString()
      await database.categories.put({
        ...category,
        label,
        source: 'custom',
        createdAt: category.createdAt ?? now,
        updatedAt: now,
      })
    },
    async setEnabled(id, enabled) {
      await ensureBuiltIns()
      const updated = await database.categories.update(id, { enabled, updatedAt: new Date().toISOString() })
      if (!updated) throw new Error('Category not found.')
    },
    async rename(id, label) {
      const category = await database.categories.get(id)
      if (!category) throw new Error('Category not found.')
      if (category.source !== 'custom') throw new Error('Built-in categories cannot be renamed.')
      await this.put({ ...category, label })
    },
    async delete(id) {
      const category = await database.categories.get(id)
      if (!category) return
      if (category.source !== 'custom') throw new Error('Built-in categories cannot be deleted.')
      await database.categories.delete(id)
    },
  }
}

export const categoryBombCategoryRepository = createCategoryBombCategoryRepository()
