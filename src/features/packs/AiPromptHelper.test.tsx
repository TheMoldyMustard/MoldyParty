import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import AiPromptHelper from './AiPromptHelper'

describe('AiPromptHelper', () => {
  it('keeps separate word counts for Impostor and Charades', async () => {
    const user = userEvent.setup()
    render(<AiPromptHelper />)
    const gameFormat = screen.getByLabelText('Game format')

    expect(screen.getByLabelText('Word count')).toHaveValue(25)
    await user.clear(screen.getByLabelText('Word count'))
    await user.type(screen.getByLabelText('Word count'), '12')

    await user.selectOptions(gameFormat, 'charades')
    expect(screen.getByLabelText('Word count')).toHaveValue(50)
    await user.clear(screen.getByLabelText('Word count'))
    await user.type(screen.getByLabelText('Word count'), '73')

    await user.selectOptions(gameFormat, 'impostor')
    expect(screen.getByLabelText('Word count')).toHaveValue(12)
    await user.selectOptions(gameFormat, 'charades')
    expect(screen.getByLabelText('Word count')).toHaveValue(73)
  })

  it.each([
    ['impostor', '12', 'Generate 12 unique items.'],
    ['charades', '73', 'Generate exactly 73 unique items.'],
  ] as const)('copies a custom word count for %s', async (game, count, expectedText) => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    render(<AiPromptHelper />)

    if (game === 'charades') await user.selectOptions(screen.getByLabelText('Game format'), 'charades')
    await user.clear(screen.getByLabelText('Word count'))
    await user.type(screen.getByLabelText('Word count'), count)
    await user.click(screen.getByRole('button', { name: 'Copy AI prompt' }))

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining(expectedText))
  })

  it('normalizes out-of-range and empty counts before use', async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    render(<AiPromptHelper />)
    const wordCount = screen.getByLabelText('Word count')

    await user.clear(wordCount)
    await user.type(wordCount, '101')
    await user.tab()
    expect(wordCount).toHaveValue(100)

    await user.clear(wordCount)
    await user.click(screen.getByRole('button', { name: 'Copy AI prompt' }))
    expect(wordCount).toHaveValue(25)
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Generate 25 unique items.'))
  })

  it('defaults Impostor hint difficulty to Normal', () => {
    render(<AiPromptHelper />)

    expect(screen.getByRole('group', { name: 'Hint difficulty' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /^Normal/ })).toBeChecked()
  })

  it.each([
    ['Easy', 'strongly related to the answer and immediately understandable'],
    ['Hard', 'distant, ambiguous association that plausibly fits several answers'],
  ])('copies %s difficulty guidance for an Impostor pack', async (label, expectedGuidance) => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    render(<AiPromptHelper />)

    await user.click(screen.getByRole('radio', { name: new RegExp(`^${label}`) }))
    await user.type(screen.getByLabelText('Pack topic'), 'Space')
    await user.click(screen.getByRole('button', { name: 'Copy AI prompt' }))

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining(expectedGuidance))
  })

  it('copies a Henyo-ready Charades prompt when that generator mode is selected', async () => {
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, 'writeText')
    render(<AiPromptHelper />)

    await user.selectOptions(screen.getByLabelText('Game format'), 'charades')
    expect(screen.queryByRole('group', { name: 'Hint difficulty' })).not.toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Charades mode'), 'henyo')
    await user.type(screen.getByLabelText('Pack topic'), 'Philippines')
    await user.click(screen.getByRole('button', { name: 'Copy AI prompt' }))

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('concrete nouns suitable for Pinoy Henyo'))
    expect(screen.getByRole('status')).toHaveTextContent('Prompt copied')
    expect(screen.getByRole('status')).toHaveAttribute('data-tone', 'success')
    expect(screen.getByRole('complementary', { name: 'Generate a ready-to-import pack' })).toHaveAttribute('data-surface', 'prompt-card')
  })
})
