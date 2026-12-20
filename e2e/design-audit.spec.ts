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

test('appearance controls apply and persist Coquette and Dark palettes', async ({ page }) => {
  await page.goto('/')

  const quickAppearance = page.getByRole('radiogroup', { name: 'Quick appearance' })
  await quickAppearance.getByRole('radio', { name: 'Coquette' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'coquette')
  await expect(page.getByTestId('theme-root')).toHaveAttribute('data-theme', 'coquette')
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#d7659b')
  expect(await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement)
    return [style.getPropertyValue('--page-bg').trim(), style.getPropertyValue('--text').trim(), style.getPropertyValue('--brand').trim()]
  })).toEqual(['#fff0f6', '#3d2432', '#d7659b'])

  await page.getByRole('button', { name: 'Settings' }).click()
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await settings.getByRole('radio', { name: 'Dark' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#211827')
  expect(await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement)
    return [style.getPropertyValue('--page-bg').trim(), style.getPropertyValue('--text').trim(), style.getPropertyValue('--brand').trim(), style.colorScheme]
  })).toEqual(['#17121d', '#f7edf4', '#f2a8cc', 'dark'])

  await page.addInitScript(() => {
    const state = window as typeof window & { __firstAppearance?: { html?: string; root?: string } }
    state.__firstAppearance = undefined
    new MutationObserver(() => {
      if (state.__firstAppearance) return
      const root = document.querySelector<HTMLElement>('.theme-root')
      if (root) state.__firstAppearance = { html: document.documentElement.dataset.theme, root: root.dataset.theme }
    }).observe(document, { childList: true, subtree: true })
  })
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByTestId('theme-root')).toHaveAttribute('data-theme', 'dark')
  expect(await page.evaluate(() => (window as typeof window & { __firstAppearance?: unknown }).__firstAppearance)).toEqual({ html: 'dark', root: 'dark' })
})

test('title appearance controls keep accessible touch targets at mobile width', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/')

  const selector = page.getByRole('radiogroup', { name: 'Quick appearance' })
  const options = selector.locator('label')
  await expect(options).toHaveCount(3)
  for (let index = 0; index < await options.count(); index += 1) {
    const box = await options.nth(index).boundingBox()
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(48)
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(48)
  }
  const settingsBox = await page.getByRole('button', { name: 'Settings' }).boundingBox()
  expect(settingsBox?.height ?? 0).toBeGreaterThanOrEqual(48)
  await page.getByRole('button', { name: 'Settings' }).click()
  const close = page.getByRole('button', { name: 'Close settings' })
  const closeBox = await close.boundingBox()
  expect(closeBox?.width ?? 0).toBeGreaterThanOrEqual(48)
  expect(closeBox?.height ?? 0).toBeGreaterThanOrEqual(48)
  expect(await close.evaluate((element) => getComputedStyle(element).borderTopWidth)).toBe('2px')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('all appearance palettes preserve text, focus, and selected-control contrast', async ({ page }) => {
  await page.goto('/')
  const selector = page.getByRole('radiogroup', { name: 'Quick appearance' })

  for (const mode of ['Light', 'Coquette', 'Dark']) {
    await selector.getByRole('radio', { name: mode }).click()
    const ratios = await page.evaluate(() => {
      const rootStyle = getComputedStyle(document.documentElement)
      const selected = document.querySelector<HTMLElement>('.appearance-selector--compact .appearance-option[data-selected="true"]')!
      const selectedStyle = getComputedStyle(selected)
      const parse = (color: string) => {
        if (color.startsWith('#')) {
          const hex = color.slice(1)
          return [0, 2, 4].map((index) => Number.parseInt(hex.slice(index, index + 2), 16))
        }
        return color.match(/[\d.]+/g)!.slice(0, 3).map(Number)
      }
      const luminance = (color: string) => {
        const [red, green, blue] = parse(color).map((value) => value / 255).map((value) => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
        return .2126 * red + .7152 * green + .0722 * blue
      }
      const contrast = (first: string, second: string) => {
        const firstLuminance = luminance(first)
        const secondLuminance = luminance(second)
        return (Math.max(firstLuminance, secondLuminance) + .05) / (Math.min(firstLuminance, secondLuminance) + .05)
      }
      const token = (name: string) => rootStyle.getPropertyValue(name).trim()
      return {
        text: contrast(token('--text'), token('--page-bg')),
        muted: contrast(token('--text-muted'), token('--page-bg')),
        link: contrast(token('--link'), token('--page-bg')),
        focus: contrast(token('--focus'), token('--page-bg')),
        selected: contrast(selectedStyle.color, selectedStyle.backgroundColor),
        danger: contrast(token('--danger-text'), token('--danger-soft')),
        success: contrast(token('--success-text'), token('--success-soft')),
        warning: contrast(token('--warning-text'), token('--brand-soft')),
        info: contrast(token('--info'), token('--surface')),
      }
    })

    expect(ratios.text, `${mode} text`).toBeGreaterThanOrEqual(4.5)
    expect(ratios.muted, `${mode} muted text`).toBeGreaterThanOrEqual(4.5)
    expect(ratios.link, `${mode} links`).toBeGreaterThanOrEqual(4.5)
    expect(ratios.focus, `${mode} focus indicator`).toBeGreaterThanOrEqual(3)
    expect(ratios.selected, `${mode} selected icon`).toBeGreaterThanOrEqual(3)
    expect(ratios.danger, `${mode} danger status`).toBeGreaterThanOrEqual(4.5)
    expect(ratios.success, `${mode} success status`).toBeGreaterThanOrEqual(4.5)
    expect(ratios.warning, `${mode} warning status`).toBeGreaterThanOrEqual(4.5)
    expect(ratios.info, `${mode} informational text`).toBeGreaterThanOrEqual(4.5)
  }
})

test('appearance controls remain operable in forced-colors mode', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await page.goto('/')

  const selector = page.getByRole('radiogroup', { name: 'Quick appearance' })
  await selector.getByRole('radio', { name: 'Coquette' }).focus()
  await expect(selector.getByRole('radio', { name: 'Coquette' })).toBeFocused()
  await expect(selector.getByRole('radio', { name: 'Coquette' }).locator('xpath=..')).toHaveCSS('outline-style', 'solid')
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByRole('dialog', { name: 'Settings' }).getByRole('radio', { name: 'Dark' })).toBeVisible()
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
