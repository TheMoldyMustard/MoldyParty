import { expect, test, type Page } from '@playwright/test'

const pagesWithInstalledClock = new WeakSet<Page>()

async function openCategoryBomb(page: Page, names: string[]) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open Category Bomb' }).click()
  await page.getByRole('button', { name: 'Create new session' }).click()
  await page.getByLabel('Session name').fill('Bomb Crew')
  await page.getByRole('button', { name: 'Set up session' }).click()
  for (let index = 3; index > names.length; index -= 1) {
    await page.getByRole('button', { name: `Remove player ${index}` }).click()
  }
  for (let index = 3; index < names.length; index += 1) {
    await page.getByRole('button', { name: 'Add player' }).click()
  }
  for (const [index, name] of names.entries()) {
    await page.getByLabel(`Player ${index + 1} name`).fill(name)
  }
  await page.getByRole('checkbox', { name: /Sound/ }).uncheck()
  await page.getByRole('checkbox', { name: /Haptics/ }).uncheck()
}

async function finishCountdown(page: Page) {
  await expect(page.getByRole('timer', { name: 'Game starts in 3 seconds' })).toBeVisible()
  await page.clock.fastForward(1_000)
  await expect(page.getByRole('timer', { name: 'Game starts in 2 seconds' })).toBeVisible()
  await page.clock.fastForward(1_000)
  await expect(page.getByRole('timer', { name: 'Game starts in 1 second' })).toBeVisible()
  await page.clock.fastForward(1_000)
}

async function armBomb(page: Page) {
  if (!pagesWithInstalledClock.has(page)) {
    await page.clock.install()
    pagesWithInstalledClock.add(page)
  }
  await page.getByRole('button', { name: 'Arm bomb' }).click()
  await finishCountdown(page)
}

async function expectBoxesNotToOverlap(page: Page, selector: string) {
  const boxes = await page.locator(selector).evaluateAll((elements) => elements.map((element) => {
    const box = element.getBoundingClientRect()
    return { label: element.className, left: box.left, right: box.right, top: box.top, bottom: box.bottom }
  }))
  for (let first = 0; first < boxes.length; first += 1) {
    for (let second = first + 1; second < boxes.length; second += 1) {
      const a = boxes[first]
      const b = boxes[second]
      const overlapWidth = Math.min(a.right, b.right) - Math.max(a.left, b.left)
      const overlapHeight = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
      expect(overlapWidth <= 1 || overlapHeight <= 1, `${a.label} and ${b.label} overlap by ${overlapWidth}×${overlapHeight}`).toBe(true)
    }
  }
}

test('radial game hides the timer, explodes on expiry, and replays', async ({ page }) => {
  await openCategoryBomb(page, ['Alex', 'Blair', 'Casey', 'Devon'])
  await expect(page.getByRole('checkbox', { name: /Add random time on pass/ })).not.toBeChecked()
  await expect(page.getByLabel('Minimum seconds', { exact: true })).toBeDisabled()
  await expect(page.getByLabel('Maximum seconds', { exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Arrange players' }).click()
  await expect(page.getByTestId('category-bomb-placement-arrow')).toBeVisible()
  await expect(page.getByTestId('category-bomb-seat')).toHaveCount(4)

  await armBomb(page)
  await expect(page.getByTestId('category-bomb-arrow')).toBeVisible()
  await expect(page.getByRole('timer')).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText(/\b\d{1,2}:\d{2}\b/)

  await page.getByRole('button', { name: /Accept .* answer and pass/ }).click()
  await expect(page.getByText(/^\+/)).toHaveCount(0)
  await page.clock.fastForward(120_000)
  await expect(page.getByRole('heading', { name: /got exploded!/ })).toBeVisible()

  await page.getByRole('button', { name: 'New bomb' }).click()
  await finishCountdown(page)
  await expect(page.getByTestId('category-bomb-arrow')).toBeVisible()
  await expect(page.getByRole('timer')).toHaveCount(0)
})

test('visible timer supports number and circular progress from a configured fuse range', async ({ page }) => {
  await openCategoryBomb(page, ['Alex', 'Blair', 'Casey'])
  await page.getByRole('radio', { name: 'Number and circle' }).check()
  await page.getByLabel('Fuse minimum seconds').fill('60')
  await page.getByLabel('Fuse maximum seconds').fill('60')
  await page.getByRole('button', { name: 'Arrange players' }).click()
  await armBomb(page)

  const timer = page.getByRole('timer')
  await expect(timer).toBeVisible()
  await expect(page.locator('.category-bomb-timer__ring')).toBeVisible()
  const initialSeconds = Number((await timer.getAttribute('aria-label'))?.match(/^([0-9]+) seconds remaining$/)?.[1])
  expect(initialSeconds).toBeGreaterThan(0)
  expect(initialSeconds).toBeLessThanOrEqual(60)
  await page.clock.fastForward(1_000)
  const nextSeconds = Number((await timer.getAttribute('aria-label'))?.match(/^([0-9]+) seconds remaining$/)?.[1])
  expect(nextSeconds).toBeLessThan(initialSeconds)
})

test('enabled pass-time bonus accepts a range and shows the actual random award', async ({ page }) => {
  await openCategoryBomb(page, ['Alex', 'Blair', 'Casey'])
  await page.getByRole('checkbox', { name: /Add random time on pass/ }).check()
  await page.getByLabel('Minimum seconds', { exact: true }).fill('1.7')
  await page.getByLabel('Maximum seconds', { exact: true }).fill('1.7')
  await page.getByRole('button', { name: 'Arrange players' }).click()
  await armBomb(page)
  await page.getByRole('button', { name: /Accept .* answer and pass/ }).click()
  await expect(page.getByText('+1.7s')).toBeVisible()
})

test('Category Shuffle can guarantee a different category after every valid pass', async ({ page }) => {
  await openCategoryBomb(page, ['Alex', 'Blair', 'Casey'])
  await page.getByRole('radio', { name: /Give every next player a new category/i }).check()
  await page.getByRole('button', { name: 'Arrange players' }).click()
  await armBomb(page)

  const category = page.locator('[data-category-id]')
  const initialCategoryId = await category.getAttribute('data-category-id')
  await page.getByRole('button', { name: /Accept .* answer and pass/ }).click()

  await expect(category).not.toHaveAttribute('data-category-id', initialCategoryId!)
  await expect(page.getByRole('status', { name: 'Category change' })).toContainText('Category changed to')
})

test('long shuffled category labels stay visible in radial and name-only portrait and landscape', async ({ page }) => {
  test.setTimeout(60_000)
  const firstLabel = 'Things that people unexpectedly discover while reorganizing a very crowded attic'
  const secondLabel = 'Items someone might carefully pack for an unusually long trip around the world'
  await openCategoryBomb(page, ['Alex', 'Blair', 'Casey'])
  await page.getByRole('button', { name: 'Manage category library' }).click()
  for (const label of [firstLabel, secondLabel]) {
    await page.getByLabel('New category').fill(label)
    await page.getByRole('button', { name: 'Add category' }).click()
    await expect(page.getByRole('checkbox', { name: label })).toBeChecked()
  }
  const builtInLabels = await page.locator('[data-surface="category-card"]').filter({ hasText: 'Built in' }).getByRole('checkbox').evaluateAll((checkboxes) => checkboxes.map((checkbox) => checkbox.getAttribute('aria-label')!))
  for (const label of builtInLabels) {
    await page.getByRole('checkbox', { name: label, exact: true }).click()
    await expect(page.getByRole('checkbox', { name: label, exact: true })).not.toBeChecked()
  }
  await page.getByRole('button', { name: '← Back to setup' }).click()
  await page.getByRole('radio', { name: /Give every next player a new category/i }).check()
  await page.getByRole('button', { name: 'Arrange players' }).click()
  await armBomb(page)
  const categoryLabel = page.locator('.category-bomb-active__category strong')
  if (![firstLabel, secondLabel].includes((await categoryLabel.textContent()) ?? '')) {
    await page.getByRole('button', { name: /Accept .* answer and pass/ }).click()
  }

  for (const viewport of [{ width: 390, height: 844 }, { width: 667, height: 375 }]) {
    await page.setViewportSize(viewport)
    await expect(categoryLabel).toHaveText(new RegExp(`${firstLabel}|${secondLabel}`))
    await expect(categoryLabel).toBeInViewport()
    await expectBoxesNotToOverlap(page, '.category-bomb-active__category strong, .category-bomb-active__exit, .category-bomb-timer, .category-bomb-button, .category-bomb-foul')
  }
  await page.getByRole('button', { name: /Accept .* answer and pass/ }).click()
  await expect(page.locator('.category-bomb-active__category strong')).toHaveText(new RegExp(`${firstLabel}|${secondLabel}`))

  await page.getByRole('button', { name: 'Abort game' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Abort game' }).click()
  await page.getByRole('button', { name: 'Create new session' }).click()
  await page.getByLabel('Session name').fill('Large Bomb Crew')
  await page.getByRole('button', { name: 'Set up session' }).click()
  for (let index = 3; index < 13; index += 1) await page.getByRole('button', { name: 'Add player' }).click()
  for (let index = 0; index < 13; index += 1) await page.getByLabel(`Player ${index + 1} name`).fill(`Player ${index + 1}`)
  await page.getByRole('checkbox', { name: /Sound/ }).uncheck()
  await page.getByRole('checkbox', { name: /Haptics/ }).uncheck()
  await page.getByRole('radio', { name: /Give every next player a new category/i }).check()
  await page.getByRole('button', { name: 'Start large-group game' }).click()
  await armBomb(page)
  if (![firstLabel, secondLabel].includes((await categoryLabel.textContent()) ?? '')) {
    await page.getByRole('button', { name: /Accept .* answer and pass/ }).click()
  }
  for (const viewport of [{ width: 390, height: 844 }, { width: 667, height: 375 }]) {
    await page.setViewportSize(viewport)
    await expect(page.locator('.category-bomb-active__category strong')).toHaveText(new RegExp(`${firstLabel}|${secondLabel}`))
    await expect(page.locator('.category-bomb-active__category strong')).toBeInViewport()
    await expectBoxesNotToOverlap(page, '.category-bomb-active__category strong, .category-bomb-active__exit, .category-bomb-timer, .category-bomb-button, .category-bomb-foul')
  }
})

test('13-player game shows only the current name and no arrow board', async ({ page }) => {
  const names = Array.from({ length: 13 }, (_, index) => `Player ${index + 1}`)
  await openCategoryBomb(page, names)
  await expect(page.getByText('Large group — current name only')).toBeVisible()
  await page.getByRole('radio', { name: 'Circle', exact: true }).check()
  await page.getByRole('button', { name: 'Start large-group game' }).click()
  await armBomb(page)

  await expect(page.locator('.category-bomb-active--name-only h1')).toHaveText(/Player \d+/)
  await expect(page.getByText('Pass to')).toBeVisible()
  await expect(page.getByRole('timer')).toBeVisible()
  await expect(page.locator('.category-bomb-timer__number')).toHaveCount(0)
  await expect(page.getByTestId('category-bomb-arrow')).toHaveCount(0)
  await expect(page.getByTestId('category-bomb-active-seat')).toHaveCount(0)
})

test('two- and eight-player rosters use balanced radial play', async ({ page }) => {
  for (const count of [2, 8]) {
    if (count > 2) {
      await page.evaluate(() => localStorage.clear())
    }
    await openCategoryBomb(page, Array.from({ length: count }, (_, index) => `Guest ${index + 1}`))
    await page.getByRole('button', { name: 'Arrange players' }).click()
    await expect(page.getByTestId('category-bomb-seat')).toHaveCount(count)
    await armBomb(page)
    await expect(page.getByTestId('category-bomb-active-seat')).toHaveCount(count)
    await expect(page.getByTestId('category-bomb-arrow')).toBeVisible()
  }
})

test('twelve maximum-length names remain separated in portrait and landscape', async ({ page }, testInfo) => {
  const names = Array.from({ length: 12 }, (_, index) => `Player${String(index + 1).padStart(2, '0')}-ABCDEFGHIJKLMNO`)
  await openCategoryBomb(page, names)
  await page.getByRole('radio', { name: 'Number and circle' }).check()
  await page.getByRole('button', { name: 'Arrange players' }).click()
  await armBomb(page)

  for (const viewport of [{ width: 390, height: 844 }, { width: 667, height: 375 }]) {
    await page.setViewportSize(viewport)
    await expect(page.getByRole('button', { name: 'Abort game' })).toBeInViewport()
    await expect(page.locator('.category-bomb-active__category span')).toBeInViewport()
    await expect(page.locator('.category-bomb-active__category strong')).toBeInViewport()
    await expectBoxesNotToOverlap(page, '[data-testid="category-bomb-active-seat"]')
    await expectBoxesNotToOverlap(page, '[data-testid="category-bomb-active-seat"], .category-bomb-button, .category-bomb-foul, .category-bomb-active__category strong, .category-bomb-timer')
    const controlsFit = await page.locator('.category-bomb-active').evaluate((root) => {
      const viewportWidth = window.innerWidth
      const viewportHeight = window.innerHeight
      return [...root.querySelectorAll<HTMLElement>('.category-bomb-button, .category-bomb-foul, .category-bomb-active__exit, .category-bomb-active__category, .category-bomb-active__category span, .category-bomb-active__category strong, .category-bomb-timer')].every((element) => {
        const box = element.getBoundingClientRect()
        return box.left >= 0 && box.top >= 0 && box.right <= viewportWidth && box.bottom <= viewportHeight
      })
    })
    expect(controlsFit).toBe(true)
    const arrowClearsBomb = await page.locator('.category-bomb-board--active').evaluate((board) => {
      const arrow = board.querySelector<HTMLElement>('.category-bomb-arrow')!
      const bomb = board.querySelector<HTMLElement>('.category-bomb-button')!
      return arrow.offsetWidth > bomb.offsetWidth / 2 + 12
    })
    expect(arrowClearsBomb).toBe(true)
    await page.screenshot({ path: testInfo.outputPath(`category-bomb-${viewport.width}x${viewport.height}.png`) })
  }
})

test('a maximum-length name keeps the bomb reachable in large-group landscape', async ({ page }, testInfo) => {
  const names = Array.from({ length: 13 }, (_, index) => `Player${String(index + 1).padStart(2, '0')}-ABCDEFGHIJKLMNO`)
  await openCategoryBomb(page, names)
  await page.getByRole('radio', { name: 'Number and circle' }).check()
  await page.getByRole('button', { name: 'Start large-group game' }).click()
  await page.setViewportSize({ width: 667, height: 375 })
  await armBomb(page)
  const bomb = await page.getByRole('button', { name: /Accept .* answer and pass/ }).boundingBox()
  expect(bomb).not.toBeNull()
  expect(bomb!.y).toBeGreaterThanOrEqual(0)
  expect(bomb!.y + bomb!.height).toBeLessThanOrEqual(375)
  await expect(page.getByRole('timer')).toBeInViewport()
  await page.screenshot({ path: testInfo.outputPath('category-bomb-name-only-667x375.png') })
})

test('a fifty-player roster can enter name-only play', async ({ page }) => {
  const names = Array.from({ length: 50 }, (_, index) => `Guest ${index + 1}`)
  await openCategoryBomb(page, names)
  await page.getByRole('button', { name: 'Start large-group game' }).click()
  await armBomb(page)
  await expect(page.locator('.category-bomb-active--name-only h1')).toHaveText(/Guest \d+/)
  await expect(page.getByTestId('category-bomb-arrow')).toHaveCount(0)
})

test('completed bomb stats survive return and continuation', async ({ page }) => {
  await openCategoryBomb(page, ['Alex', 'Blair', 'Casey'])
  await page.getByRole('button', { name: 'Arrange players' }).click()
  await armBomb(page)
  await page.getByRole('button', { name: /Accept .* answer and pass/ }).click()
  await page.clock.fastForward(120_000)

  await expect(page.getByLabel('Completed bomb stats')).toContainText('1 accepted answer')
  await page.getByRole('button', { name: 'Return to sessions' }).click()
  await expect(page.getByRole('heading', { name: 'Category Bomb sessions' })).toBeVisible()
  await page.getByRole('button', { name: 'View stats for Bomb Crew' }).click()
  const bombStats = page.getByRole('table', { name: 'Bomb Crew Category Bomb session stats' })
  await expect(bombStats).toContainText('Alex')
  await expect(bombStats.locator('..')).toHaveAttribute('data-surface', 'score-table')
  await expect(page.getByLabel('Category Bomb session totals')).toHaveAttribute('data-surface', 'score-summary')
  await expect(page.getByLabel('Category Bomb session totals')).toContainText('1 bombs')

  await page.getByRole('button', { name: '← Sessions' }).click()
  await page.getByRole('button', { name: 'Continue Bomb Crew' }).click()
  await expect(page.getByLabel('Player 1 name')).toHaveValue('Alex')
  await expect(page.getByLabel('Player 1 name')).toBeEnabled()
  await page.getByLabel('Player 1 name').fill('Alexandra')
  await page.getByRole('button', { name: 'Add player' }).click()
  await page.getByLabel('Player 4 name').fill('Devon')
  await expect(page.getByRole('button', { name: /Remove player/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Arrange players' }).click()
  await page.getByRole('button', { name: '← Setup' }).click()
  await page.getByRole('button', { name: '← MoldyParty' }).click()
  await page.getByRole('button', { name: 'View stats for Bomb Crew' }).click()

  const updatedStats = page.getByRole('table', { name: 'Bomb Crew Category Bomb session stats' })
  await expect(updatedStats.getByRole('rowheader', { name: 'Alexandra', exact: true })).toBeVisible()
  await expect(updatedStats.getByRole('rowheader', { name: 'Alex', exact: true })).toHaveCount(0)
  await expect(updatedStats.getByRole('row', { name: /Devon/ })).toContainText('0')
})
