import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { CategoryBombCategory } from '../../domain/categoryBombCategories'
import CategoryBombCategoryManager from './CategoryBombCategoryManager'
import type { CategoryBombCategoryRepository } from './categoryBombCategoryDb'

function memoryRepository(initial: CategoryBombCategory[] = []): CategoryBombCategoryRepository {
  let categories = structuredClone(initial)
  return {
    list: async () => structuredClone(categories),
    put: async (category) => { categories = [...categories.filter((saved) => saved.id !== category.id), structuredClone(category)] },
    setEnabled: async (id, enabled) => { categories = categories.map((category) => category.id === id ? { ...category, enabled } : category) },
    rename: async (id, label) => { categories = categories.map((category) => category.id === id ? { ...category, label } : category) },
    delete: async (id) => { categories = categories.filter((category) => category.id !== id) },
  }
}

describe('CategoryBombCategoryManager', () => {
  it('adds a custom category enabled and lets the user toggle it', async () => {
    const user = userEvent.setup()
    render(<CategoryBombCategoryManager repository={memoryRepository()} onBack={() => undefined} />)

    await user.type(screen.getByLabelText('New category'), 'Things grandparents say')
    await user.click(screen.getByRole('button', { name: 'Add category' }))

    const toggle = await screen.findByRole('checkbox', { name: 'Things grandparents say' })
    expect(toggle).toBeChecked()
    await user.click(toggle)
    expect(toggle).not.toBeChecked()
  })

  it('imports generated category JSON and shows the example-answer preview', async () => {
    const user = userEvent.setup()
    render(<CategoryBombCategoryManager repository={memoryRepository()} onBack={() => undefined} />)
    await user.click(screen.getByRole('tab', { name: 'Import AI JSON' }))
    await user.click(screen.getByLabelText('Generated category JSON'))
    await user.paste(JSON.stringify({
      libraryName: 'Family Night',
      categories: [{
        label: 'Things found in a kitchen',
        exampleAnswers: ['Spoon', 'Plate', 'Pan', 'Fridge', 'Rice cooker'],
      }],
    }))
    await user.click(screen.getByRole('button', { name: 'Import categories' }))

    expect(await screen.findByRole('checkbox', { name: 'Things found in a kitchen' })).toBeChecked()
    expect(screen.getByText('Spoon · Plate · Pan · Fridge · Rice cooker')).toBeInTheDocument()
  })

  it('copies a Party Brief prompt instead of an answer-pack prompt', async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    render(<CategoryBombCategoryManager repository={memoryRepository()} onBack={() => undefined} />)
    await user.type(screen.getByLabelText('Party brief'), 'Filipino family reunion')
    await user.click(screen.getByRole('button', { name: 'Copy Category Bomb AI prompt' }))

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('party brief: Filipino family reunion'))
    expect(screen.getByRole('status')).toHaveTextContent('Prompt copied')
  })
})
