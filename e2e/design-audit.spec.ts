import { expect, test } from '@playwright/test'

test('PWA metadata advertises the light butter theme', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#efbd18')
  const manifest = await page.evaluate(async () => {
    const href = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')?.href
    if (!href) throw new Error('Manifest link is missing')
    return fetch(href).then((response) => response.json()) as Promise<{ theme_color: string; background_color: string }>
  })
  expect(manifest.theme_color).toBe('#efbd18')
  expect(manifest.background_color).toBe('#fff6d8')
})

for (const viewport of [
  { width: 320, height: 720 },
  { width: 375, height: 812 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`home and Roulette remain reachable at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport)
    await page.goto('/')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

    const visibleButtons = page.locator('button:visible')
    for (let index = 0; index < await visibleButtons.count(); index += 1) {
      const box = await visibleButtons.nth(index).boundingBox()
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(48)
    }

    await page.keyboard.press('Tab')
    const focusIndicator = await page.evaluate(() => {
      const active = document.activeElement
      if (!(active instanceof HTMLElement)) return null
      const style = getComputedStyle(active)
      return { width: Number.parseFloat(style.outlineWidth), style: style.outlineStyle }
    })
    expect(focusIndicator?.style).toBe('solid')
    expect(focusIndicator?.width ?? 0).toBeGreaterThanOrEqual(3)

    await page.getByRole('button', { name: 'Open Name Roulette' }).click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.getByLabel('Name 1').fill('Alexandria Longname')
    await page.getByLabel('Name 2').fill('Bartholomew Longname')
    await expect(page.getByRole('img', { name: 'Roulette wheel with 2 names' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  })
}

test('home remains usable at 200 percent text size', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/')
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
  await expect(page.getByRole('heading', { name: 'MoldyParty' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open Impostor' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
