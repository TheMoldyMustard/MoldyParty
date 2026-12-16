import { expect, test } from '@playwright/test'

test('Featured Deck previews the next game without page overflow at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/')

  const cards = page.getByRole('article')
  const first = await cards.nth(0).boundingBox()
  const second = await cards.nth(1).boundingBox()

  expect(first).not.toBeNull()
  expect(second).not.toBeNull()
  expect(second!.x).toBeLessThanOrEqual(280)
  expect(second!.x + second!.width).toBeGreaterThan(320)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('two consecutive Next commands do not reselect the intermediate game', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Next game' }).click()
  await expect(page.getByRole('status')).toContainText('Forehead Charades')

  const observedStatuses = await page.evaluate(async () => {
    const status = document.querySelector<HTMLElement>('[role="status"]')!
    const next = document.querySelector<HTMLButtonElement>('[aria-label="Next game"]')!
    const values = [status.textContent ?? '']
    const observer = new MutationObserver(() => values.push(status.textContent ?? ''))
    observer.observe(status, { childList: true, subtree: true, characterData: true })
    next.click()
    await new Promise((resolve) => window.setTimeout(resolve, 700))
    observer.disconnect()
    return values
  })

  expect(observedStatuses).toContain('Game 3 of 4: Category Bomb')
  expect(observedStatuses.slice(observedStatuses.indexOf('Game 3 of 4: Category Bomb') + 1)).not.toContain('Game 2 of 4: Forehead Charades')
  await expect(page.getByRole('status')).toHaveText('Game 3 of 4: Category Bomb')
})
