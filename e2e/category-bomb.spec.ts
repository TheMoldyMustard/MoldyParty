import { expect, test, type Page } from '@playwright/test'

const pagesWithInstalledClock = new WeakSet<Page>()

async function openCategoryBomb(page: Page, names: string[], appearance?: 'Light' | 'Dark' | 'Coquette') {
  await page.goto('/')
  if (appearance) {
    await page.getByRole('radiogroup', { name: 'Quick appearance' }).getByRole('radio', { name: appearance }).check()
  }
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

for (const appearance of ['Light', 'Dark', 'Coquette'] as const) {
  test(`the category flash is readable and keeps the fuse and passing active in ${appearance}`, async ({ page }) => {
    await openCategoryBomb(page, ['Alex', 'Blair', 'Casey'], appearance)
    await expect(page.locator('html')).toHaveAttribute('data-theme', appearance.toLowerCase())
    await page.getByRole('radio', { name: 'Number and circle' }).check()
    await page.getByRole('radio', { name: /Give every next player a new category/i }).check()
    await page.getByRole('button', { name: 'Arrange players' }).click()
    await armBomb(page)

    const bomb = page.getByRole('button', { name: /Accept .* answer and pass/ })
    const timer = page.getByRole('timer')
    const category = page.locator('[data-category-id]')
    const flash = category.filter({ hasText: 'New category' })
    const backdrop = page.locator('.category-bomb-active__category-backdrop')
    await expect(timer).toBeVisible()
    await expect(flash).toHaveCount(0)
    const startingBox = await bomb.boundingBox()
    expect(startingBox).not.toBeNull()
    await bomb.click()
    await expect(flash).toBeVisible()
    await expect(backdrop).toBeVisible()
    await expect(backdrop).toHaveCSS('pointer-events', 'none')
    expect(await backdrop.boundingBox()).toEqual(await page.locator('.category-bomb-active').boundingBox())
    expect(await bomb.boundingBox()).toEqual(startingBox)
    const ratios = await backdrop.evaluate((element) => {
      const board = element.parentElement!
      const context = document.createElement('canvas').getContext('2d')!
      const luminance = (color: string) => {
        context.fillStyle = color
        context.fillRect(0, 0, 1, 1)
        const [r, g, b] = context.getImageData(0, 0, 1, 1).data
        const [red, green, blue] = [r, g, b].map((channel) => {
          const srgb = channel / 255
          return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue
      }
      const contrast = (first: string, second: string) => {
        const a = luminance(first)
        const b = luminance(second)
        return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
      }
      const style = getComputedStyle(element)
      const token = (name: string) => style.getPropertyValue(name).trim()
      const color = (selector: string) => getComputedStyle(board.querySelector(selector)!).color
      const backdropColor = style.backgroundColor
      const bombColors = [token('--game-category-bomb'), token('--bomb-highlight')]
      return {
        visibleShift: Math.min(contrast(backdropColor, token('--surface-raised')), contrast(backdropColor, token('--page-bg'))),
        category: contrast(color('[data-category-id] strong'), backdropColor),
        categoryStatus: contrast(color('[data-category-id] span'), backdropColor),
        abort: contrast(color('.category-bomb-active__exit'), backdropColor),
        timer: contrast(color('.category-bomb-timer__number'), token('--surface-raised')),
        passPrompt: Math.min(...bombColors.map((bg) => contrast(color('.category-bomb-button__prompt'), bg))),
        nextPlayer: Math.min(...bombColors.map((bg) => contrast(color('.category-bomb-current-status'), bg))),
      }
    })
    const { visibleShift, ...textRatios } = ratios
    expect(visibleShift, `${appearance} flash against the normal surface`).toBeGreaterThan(1.25)
    for (const [label, ratio] of Object.entries(textRatios)) {
      expect(ratio, `${appearance} ${label}`).toBeGreaterThanOrEqual(4.5)
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(backdrop).toHaveCSS('animation-name', 'none')
    await expect(backdrop).toHaveCSS('opacity', '1')
    const flashedId = await flash.getAttribute('data-category-id')
    const nextPassLabel = await bomb.getAttribute('aria-label')
    const remaining = await timer.getAttribute('aria-label')

    await page.clock.fastForward(1_050)
    await expect(timer).not.toHaveAttribute('aria-label', remaining!)
    await expect(flash).toBeVisible()
    await bomb.click()
    await expect(bomb).not.toHaveAttribute('aria-label', nextPassLabel!)
    await expect(flash).not.toHaveAttribute('data-category-id', flashedId!)
    expect(await bomb.boundingBox()).toEqual(startingBox)

    await page.clock.fastForward(650)
    await expect(flash).toBeVisible()
    await page.clock.fastForward(2_000)
    await expect(flash).toHaveCount(0)
    await expect(backdrop).toHaveCount(0)
  })
}

for (const { label, sound, shuffle, expectedTones } of [
  { label: 'plays a distinct cue for a category change', sound: true, shuffle: true, expectedTones: 2 },
  { label: 'plays the ordinary cue for an unchanged category', sound: true, shuffle: false, expectedTones: 1 },
  { label: 'stays silent for a category change when Sound is off', sound: false, shuffle: true, expectedTones: 0 },
]) {
  test(label, async ({ page }) => {
    await page.addInitScript(() => {
      const createOscillator = AudioContext.prototype.createOscillator
      AudioContext.prototype.createOscillator = function () {
        const oscillator = createOscillator.call(this)
        const start = oscillator.start.bind(oscillator)
        oscillator.start = (when) => {
          const root = document.documentElement
          root.dataset.tonesStarted = String(Number(root.dataset.tonesStarted ?? '0') + 1)
          start(when)
        }
        return oscillator
      }
    })
    await openCategoryBomb(page, ['Alex', 'Blair', 'Casey'])
    await page.getByRole('checkbox', { name: /Sound/ }).setChecked(sound)
    if (shuffle) await page.getByRole('radio', { name: /Give every next player a new category/i }).check()
    await page.getByRole('button', { name: 'Arrange players' }).click()
    await armBomb(page)
    const tonesStarted = async () => Number(await page.locator('html').getAttribute('data-tones-started') ?? '0')
    const before = await tonesStarted()
    await page.getByRole('button', { name: /Accept .* answer and pass/ }).click()
    expect(await tonesStarted() - before).toBe(expectedTones)
  })
}

test('short and long shuffled labels fit without moving the bomb in either layout', async ({ page }) => {
  test.setTimeout(60_000)
  const firstLabel = 'Things that people unexpectedly discover while reorganizing a very crowded attic'
  const secondLabel = 'Bridges'
  await openCategoryBomb(page, ['Alex', 'Blair', 'Casey'])
  await page.getByRole('button', { name: 'Manage category library' }).click()
  for (const label of [firstLabel, secondLabel]) {
    await page.getByRole('textbox', { name: 'New category', exact: true }).fill(label)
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
  await page.getByRole('radio', { name: 'Number and circle' }).check()
  await page.getByRole('button', { name: 'Arrange players' }).click()
  await armBomb(page)
  const categoryLabel = page.locator('.category-bomb-active__category strong')
  const newCategory = page.locator('[data-category-id]').filter({ hasText: 'New category' })
  const bomb = page.getByRole('button', { name: /Accept .* answer and pass/ })
  const assertStableBomb = async () => {
    await expect(newCategory).toHaveCount(0)
    const startingBox = await bomb.boundingBox()
    expect(startingBox).not.toBeNull()
    await expect(categoryLabel).toHaveText(new RegExp(`${firstLabel}|${secondLabel}`))
    for (const pass of [1, 2]) {
      const previousLabel = await categoryLabel.textContent()
      await bomb.click()
      await expect(newCategory).toBeVisible()
      await expect(categoryLabel).toHaveText(previousLabel === firstLabel ? secondLabel : firstLabel)
      await expect(categoryLabel).toBeInViewport({ ratio: 1 })
      expect(await bomb.boundingBox(), `while pass ${pass} flashes`).toEqual(startingBox)
      await expectBoxesNotToOverlap(page, '.category-bomb-active__category strong, .category-bomb-active__exit, .category-bomb-timer, .category-bomb-button, .category-bomb-foul')
      await page.clock.fastForward(1_700)
      await expect(newCategory).toHaveCount(0)
      expect(await bomb.boundingBox(), `after pass ${pass} settles`).toEqual(startingBox)
    }
  }
  const viewports = [{ width: 390, height: 844 }, { width: 667, height: 375 }]
  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    await assertStableBomb()
  }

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
  await page.getByRole('radio', { name: 'Number and circle' }).check()
  await page.getByRole('button', { name: 'Start large-group game' }).click()
  await armBomb(page)
  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    await assertStableBomb()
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
